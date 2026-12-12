import { ASSET_HEALTH_MAX, FACTORY_BUILD_COST, FACTORY_MAX_PER_COUNTRY, FACTORY_NAMES } from '../config';
import { CHEAPEST_FACTORY_PRICE, factoryTypeOf } from '../factories';
import { DEFAULT_BATCHES } from './factories';
import type { PlayerRow } from '../db';
import { randomPointInCountry } from '../geo';
import { badRequest, conflict, insufficientFunds } from '../http/errors';
import { accrueIncome } from './economy';
import type { AssetKind } from './war';

/**
 * The strategic map of a country. Every province carries a real point, and
 * every country holds ports, plants, hospitals and garrisons that a missile
 * can be aimed at by name.
 */
export interface SiteView {
	id: string;
	kind: AssetKind;
	nameFa: string;
	provinceId: string;
	provinceFa: string;
	lat: number;
	lon: number;
	health: number;
	destroyed: boolean;
}

interface SiteRow {
	id: string;
	kind: AssetKind;
	name_fa: string;
	province_id: string;
	province_fa: string | null;
	lat: number | null;
	lon: number | null;
	health: number;
	destroyed_at: number | null;
}

/**
 * A room world is a copy of the free map. Rooms created before the copy included
 * the strategic sites have countries with no sites at all, which left the focus
 * view empty and a salvo with nothing to name. The copy is filled in the first
 * time such a country is read, and only while it is still empty.
 */
async function healRoomSites(db: D1Database, countryId: string): Promise<void> {
	const room = countryId.slice(0, countryId.indexOf('.'));
	if (!room) return;
	const row = await db
		.prepare('SELECT COUNT(*) AS total FROM country_assets WHERE country_id = ?')
		.bind(countryId)
		.first<{ total: number }>();
	if ((row?.total ?? 0) > 0) return;
	await db
		.prepare(
			`INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, hits, destroyed_at, repaired_at, lat, lon)
			 SELECT ?, a.id, a.province_id, a.kind, a.name_fa, a.health, 0, NULL, NULL, a.lat, a.lon
			   FROM country_assets a
			  WHERE a.country_id = ?`,
		)
		.bind(countryId, countryId.slice(countryId.indexOf('.') + 1))
		.run();
}

export async function sitesOf(db: D1Database, countryId: string): Promise<SiteView[]> {
	if (countryId.indexOf('.') > 0) await healRoomSites(db, countryId);
	const { results } = await db
		.prepare(
			`SELECT a.id, a.kind, a.name_fa, a.province_id, p.name_fa AS province_fa, a.lat, a.lon, a.health, a.destroyed_at
			 FROM country_assets a
			 LEFT JOIN country_provinces p ON p.country_id = a.country_id AND p.id = a.province_id
			 WHERE a.country_id = ?
			 ORDER BY CASE a.kind WHEN 'capital' THEN 0 WHEN 'port' THEN 1 WHEN 'refinery' THEN 2 WHEN 'power-plant' THEN 3
			   WHEN 'airport' THEN 4 WHEN 'water' THEN 5 WHEN 'telecom' THEN 6 WHEN 'hospital' THEN 7 WHEN 'university' THEN 8
			   WHEN 'factory' THEN 9 WHEN 'dam' THEN 10 WHEN 'rail' THEN 11 ELSE 12 END, a.name_fa`,
		)
		.bind(countryId)
		.all<SiteRow>();

	return results.map((row) => ({
		id: row.id,
		kind: row.kind,
		nameFa: row.name_fa,
		provinceId: row.province_id,
		provinceFa: row.province_fa ?? row.province_id,
		lat: row.lat ?? 0,
		lon: row.lon ?? 0,
		health: row.health,
		destroyed: row.destroyed_at !== null,
	}));
}

export interface SiteSummary {
	centers: number;
	barracks: number;
	broken: number;
}

export function summariseSites(sites: SiteView[]): SiteSummary {
	return {
		centers: sites.filter((site) => site.kind !== 'barracks').length,
		barracks: sites.filter((site) => site.kind === 'barracks').length,
		broken: sites.filter((site) => site.destroyed || site.health <= 0).length,
	};
}

/** One factory as the industrial desk lists it. */
export interface FactorySite {
	id: string;
	nameFa: string;
	provinceFa: string;
	lat: number;
	lon: number;
	health: number;
	destroyed: boolean;
}

export interface FactorySheet {
	price: number;
	max: number;
	count: number;
	standing: number;
	sites: FactorySite[];
}

function asFactory(site: SiteView): FactorySite {
	return {
		id: site.id,
		nameFa: site.nameFa,
		provinceFa: site.provinceFa,
		lat: site.lat,
		lon: site.lon,
		health: site.health,
		destroyed: site.destroyed,
	};
}

/** The country's factories, what the next one costs, and whether one may be built. */
export async function factorySheet(db: D1Database, countryId: string | null): Promise<FactorySheet> {
	const sites = countryId ? await sitesOf(db, countryId) : [];
	const factories = sites.filter((site) => site.kind === 'factory');
	return {
		price: CHEAPEST_FACTORY_PRICE,
		max: FACTORY_MAX_PER_COUNTRY,
		count: factories.length,
		standing: factories.filter((site) => !site.destroyed && site.health > 0).length,
		sites: factories.map(asFactory),
	};
}

export interface BuiltFactory {
	factory: FactorySite;
	sheet: FactorySheet;
	spent: number;
	centers: number;
}

interface ProvincePoint {
	id: string;
	name_fa: string;
	lat: number | null;
	lon: number | null;
}

/**
 * Raise a factory in the country: the treasury pays, and a new site appears at
 * a random point inside the border, in the province nearest to it. It counts
 * as one of the country's important centres from that moment on, so it both
 * earns and can be hit.
 */
export async function buildFactory(
	db: D1Database,
	playerInput: PlayerRow,
	now: number,
	typeId?: string | null,
): Promise<BuiltFactory> {
	const countryId = playerInput.capital_country_id;
	if (!countryId) throw badRequest('کشور شما پیدا نشد.');
	const chosen = typeId ? factoryTypeOf(typeId) : null;
	if (typeId && !chosen) throw badRequest('این نوع کارخانه وجود ندارد.', { field: 'typeId' });
	const price = chosen ? chosen.price : FACTORY_BUILD_COST;
	const { player } = await accrueIncome(db, playerInput, now);
	const sites = await sitesOf(db, countryId);
	const factories = sites.filter((site) => site.kind === 'factory');
	if (factories.length >= FACTORY_MAX_PER_COUNTRY) {
		throw conflict(`این کشور به سقف ${FACTORY_MAX_PER_COUNTRY} کارخانه رسیده است`, { field: 'factory' });
	}
	if (player.money < price) {
		throw insufficientFunds(
			`ساخت این کارخانه $${price.toLocaleString('en-US')} است و خزانه $${player.money.toLocaleString('en-US')} دارد`,
		);
	}

	const point = randomPointInCountry(
		countryId,
		sites.map((site) => ({ lat: site.lat, lon: site.lon })),
	);
	if (!point) throw conflict('برای این کشور نقشه‌ای ثبت نشده است', { field: 'factory' });

	const { results: provinces } = await db
		.prepare('SELECT id, name_fa, lat, lon FROM country_provinces WHERE country_id = ?')
		.bind(countryId)
		.all<ProvincePoint>();
	const names = new Map(provinces.map((province) => [province.id, province.name_fa]));
	// The province is read off the sites already standing on the map: they carry
	// real coordinates, while many provinces do not, and a factory named after a
	// province on the other side of the country would be a lie.
	let homeId: string | null = null;
	let shortest = Infinity;
	for (const site of sites) {
		const gap = Math.hypot(site.lon - point.lon, site.lat - point.lat);
		if (gap < shortest) {
			shortest = gap;
			homeId = site.provinceId;
		}
	}
	if (!homeId) {
		for (const province of provinces) {
			if (province.lat === null || province.lon === null) continue;
			const gap = Math.hypot(province.lon - point.lon, province.lat - point.lat);
			if (gap < shortest) {
				shortest = gap;
				homeId = province.id;
			}
		}
	}
	homeId = homeId ?? provinces[0]?.id ?? null;
	if (!homeId) throw conflict('برای این کشور استانی ثبت نشده است', { field: 'factory' });

	const provinceFa = names.get(homeId) ?? homeId;
	const kindFa = chosen ? chosen.nameFa : FACTORY_NAMES[factories.length % FACTORY_NAMES.length];
	const nameFa = `${kindFa} ${provinceFa}`;
	const id = `${countryId}-factory-${now.toString(36)}${(factories.length + 1).toString(36)}`;
	const site: SiteView = {
		id,
		kind: 'factory',
		nameFa,
		provinceId: homeId,
		provinceFa,
		lat: point.lat,
		lon: point.lon,
		health: ASSET_HEALTH_MAX,
		destroyed: false,
	};

	const results = await db.batch([
		db.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?').bind(price, player.id, price),
		db
			.prepare(
				`INSERT INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon, factory_type, factory_batches)
				 VALUES (?, ?, ?, 'factory', ?, ?, ?, ?, ?, ?)`,
			)
			.bind(countryId, id, homeId, nameFa, ASSET_HEALTH_MAX, point.lat, point.lon, chosen?.id ?? null, chosen ? DEFAULT_BATCHES : 0),
	]);
	if (results[0].meta.changes === 0) throw insufficientFunds('خزانه در همین لحظه تغییر کرد، دوباره تلاش کنید');

	return {
		factory: asFactory(site),
		sheet: await factorySheet(db, countryId),
		spent: price,
		centers: summariseSites([...sites, site]).centers,
	};
}
