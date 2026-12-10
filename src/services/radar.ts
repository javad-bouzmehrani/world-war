import {
	BLOC_MIN_MEMBERS,
	RADAR_AUTO_MISSILES,
	RADAR_DEFENSE_ITEMS,
	RADAR_MAX_PER_PLAYER,
	RADAR_PRICE,
	RADAR_RANGE_KM,
	getItem,
} from '../config';
import type { PlayerRow } from '../db';
import { insideCountry } from '../geo';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { accrueIncome } from './economy';
import { greatCircleKm, type GeoPoint } from './logistics';

/**
 * Early warning radar. A dish the player plants on their own soil or an ally's,
 * with a range drawn on the globe. From then on, anything crossing that circle
 * on its way to the owner is answered by batteries the station buys itself, at
 * the player's expense, up to the limit they set when they bought it.
 */

export interface RadarRow {
	id: string;
	player_id: string;
	country_id: string;
	lat: number;
	lon: number;
	range_km: number;
	defense_item_id: string;
	built_at: number;
}

export interface RadarView {
	id: string;
	countryId: string;
	countryNameFa: string;
	lat: number;
	lon: number;
	rangeKm: number;
	defenseItemId: string;
	defenseNameFa: string;
	builtAt: number;
}

/** A country the dish may stand in: the player's own, or an ally's. */
export interface RadarCountry {
	id: string;
	nameFa: string;
	ally: boolean;
}

export interface RadarBattery {
	id: string;
	nameFa: string;
	capacity: number;
	price: number;
}

export interface RadarSetup {
	price: number;
	rangeKm: number;
	autoMissiles: number;
	max: number;
	/** Two flags at least make an alliance, so allies only count when it holds. */
	allianceActive: boolean;
	countries: RadarCountry[];
	batteries: RadarBattery[];
	radars: RadarView[];
}

/** What a station bought on its own when a salvo crossed it. */
export interface RadarAnswer {
	units: number;
	spent: number;
	itemId: string;
	tier: number;
	capacity: number;
	quantity: number;
}

interface CountryRow {
	id: string;
	name_fa: string;
}

interface RadarJoinRow extends RadarRow {
	country_name_fa: string;
}

const RADAR_JOIN = `SELECT r.*, c.name_fa AS country_name_fa
	FROM radars r JOIN countries c ON c.id = r.country_id`;

function viewOf(row: RadarJoinRow): RadarView {
	const item = getItem(row.defense_item_id);
	return {
		id: row.id,
		countryId: row.country_id,
		countryNameFa: row.country_name_fa,
		lat: row.lat,
		lon: row.lon,
		rangeKm: row.range_km,
		defenseItemId: row.defense_item_id,
		defenseNameFa: item?.nameFa ?? row.defense_item_id,
		builtAt: row.built_at,
	};
}

export async function radarsOf(db: D1Database, playerId: string): Promise<RadarView[]> {
	const { results } = await db
		.prepare(`${RADAR_JOIN} WHERE r.player_id = ? ORDER BY r.built_at DESC`)
		.bind(playerId)
		.all<RadarJoinRow>();
	return results.map(viewOf);
}

/**
 * Where a dish may go: every country the player holds, plus every country held
 * by an alliance member while that alliance is large enough to be worth it.
 */
export async function radarCountries(db: D1Database, playerId: string): Promise<{ countries: RadarCountry[]; allianceActive: boolean }> {
	const own = await db
		.prepare('SELECT id, name_fa FROM countries WHERE owner_id = ? ORDER BY name_fa')
		.bind(playerId)
		.all<CountryRow>();
	const countries: RadarCountry[] = own.results.map((row) => ({ id: row.id, nameFa: row.name_fa, ally: false }));

	const bloc = await db
		.prepare('SELECT bloc_id FROM bloc_members WHERE player_id = ?')
		.bind(playerId)
		.first<{ bloc_id: string }>();
	if (!bloc) return { countries, allianceActive: false };

	const mates = await db
		.prepare('SELECT count(*) AS members FROM bloc_members WHERE bloc_id = ?')
		.bind(bloc.bloc_id)
		.first<{ members: number }>();
	const allianceActive = (mates?.members ?? 0) >= BLOC_MIN_MEMBERS;
	if (!allianceActive) return { countries, allianceActive };

	const allied = await db
		.prepare(
			`SELECT c.id, c.name_fa FROM countries c
			 JOIN bloc_members m ON m.player_id = c.owner_id
			 WHERE m.bloc_id = ? AND c.owner_id <> ?
			 ORDER BY c.name_fa`,
		)
		.bind(bloc.bloc_id, playerId)
		.all<CountryRow>();
	for (const row of allied.results) countries.push({ id: row.id, nameFa: row.name_fa, ally: true });
	return { countries, allianceActive };
}

function batteryCatalogue(): RadarBattery[] {
	const out: RadarBattery[] = [];
	for (const id of RADAR_DEFENSE_ITEMS) {
		const item = getItem(id);
		if (!item || !item.capacity) continue;
		out.push({ id: item.id, nameFa: item.nameFa, capacity: item.capacity, price: item.price });
	}
	return out;
}

export async function radarSetup(db: D1Database, player: PlayerRow): Promise<RadarSetup> {
	const { countries, allianceActive } = await radarCountries(db, player.id);
	return {
		price: RADAR_PRICE,
		rangeKm: RADAR_RANGE_KM,
		autoMissiles: RADAR_AUTO_MISSILES,
		max: RADAR_MAX_PER_PLAYER,
		allianceActive,
		countries,
		batteries: batteryCatalogue(),
		radars: await radarsOf(db, player.id),
	};
}

export interface PlaceRadarInput {
	lat: number;
	lon: number;
	defenseItemId: string;
}

/**
 * Plant a dish. The point has to fall inside a border the player is allowed to
 * build in, so a station can never float in the sea or sit on a stranger's land.
 */
export async function placeRadar(
	db: D1Database,
	playerInput: PlayerRow,
	input: PlaceRadarInput,
	now: number,
): Promise<{ radar: RadarView; setup: RadarSetup }> {
	if (!RADAR_DEFENSE_ITEMS.includes(input.defenseItemId as (typeof RADAR_DEFENSE_ITEMS)[number])) {
		throw badRequest('نوع پدافند این رادار را انتخاب کن.', { field: 'defenseItemId' });
	}
	if (!Number.isFinite(input.lat) || !Number.isFinite(input.lon) || Math.abs(input.lat) > 90 || Math.abs(input.lon) > 180) {
		throw badRequest('مختصات این نقطه معتبر نیست.', { field: 'lat' });
	}

	const owned = await db
		.prepare('SELECT count(*) AS count FROM radars WHERE player_id = ?')
		.bind(playerInput.id)
		.first<{ count: number }>();
	if ((owned?.count ?? 0) >= RADAR_MAX_PER_PLAYER) {
		throw conflict(`حداکثر ${RADAR_MAX_PER_PLAYER} رادار می‌توانی داشته باشی.`);
	}

	const { countries } = await radarCountries(db, playerInput.id);
	const spot = countries.find((country) => insideCountry(country.id, input.lon, input.lat));
	if (!spot) {
		throw badRequest('این نقطه داخل کشور خودت یا کشور متحدانت نیست.', { field: 'lat' });
	}

	const { player } = await accrueIncome(db, playerInput, now);
	if (player.money < RADAR_PRICE) {
		throw insufficientFunds(
			`این رادار $${RADAR_PRICE.toLocaleString('en-US')} است و تو $${player.money.toLocaleString('en-US')} داری`,
		);
	}

	const id = crypto.randomUUID();
	const lat = Math.round(input.lat * 1000) / 1000;
	const lon = Math.round(input.lon * 1000) / 1000;
	const charged = await db
		.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?')
		.bind(RADAR_PRICE, player.id, RADAR_PRICE)
		.run();
	if (charged.meta.changes === 0) throw insufficientFunds('موجودی‌ات همین حالا عوض شد؛ دوباره بزن.');

	await db
		.prepare(
			`INSERT INTO radars (id, player_id, country_id, lat, lon, range_km, defense_item_id, built_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(id, player.id, spot.id, lat, lon, RADAR_RANGE_KM, input.defenseItemId, now)
		.run();

	const row = await db.prepare(`${RADAR_JOIN} WHERE r.id = ?`).bind(id).first<RadarJoinRow>();
	if (!row) throw notFound('رادار ثبت نشد.');
	return { radar: viewOf(row), setup: await radarSetup(db, { ...player, money: player.money - RADAR_PRICE }) };
}

/** Every dish of the player whose circle covers at least one point of the path. */
export async function coveringRadars(db: D1Database, playerId: string, path: readonly GeoPoint[]): Promise<RadarRow[]> {
	if (path.length === 0) return [];
	const { results } = await db.prepare('SELECT * FROM radars WHERE player_id = ?').bind(playerId).all<RadarRow>();
	return results.filter((radar) =>
		path.some((point) => greatCircleKm(point, { lat: radar.lat, lon: radar.lon }) <= radar.range_km),
	);
}

/**
 * A salvo crossing the circle is met by batteries the station buys on the spot:
 * enough of the type the player chose to stop the whole salvo, up to the limit
 * on the dish, and never more than the player's balance can carry.
 */
export async function radarAnswer(
	db: D1Database,
	playerId: string,
	path: readonly GeoPoint[],
	incoming: number,
	now: number,
): Promise<RadarAnswer | null> {
	const covering = await coveringRadars(db, playerId, path);
	if (covering.length === 0) return null;

	const best = covering
		.map((radar) => ({ radar, item: getItem(radar.defense_item_id) }))
		.filter((row) => row.item?.kind === 'defense' && row.item.capacity)
		.sort((a, b) => (b.item?.capacity ?? 0) - (a.item?.capacity ?? 0))[0];
	if (!best || !best.item || !best.item.capacity) return null;

	const capacity = best.item.capacity;
	const wanted = Math.ceil(Math.min(Math.max(1, incoming), RADAR_AUTO_MISSILES) / capacity);
	const balance = await db.prepare('SELECT money FROM players WHERE id = ?').bind(playerId).first<{ money: number }>();
	const price = best.item.price;
	const affordable = Math.floor((balance?.money ?? 0) / price);
	const units = Math.min(wanted, affordable);
	if (units < 1) return null;

	const spent = units * price;
	const charged = await db
		.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?')
		.bind(spent, playerId, spent)
		.run();
	if (charged.meta.changes === 0) return null;

	await db
		.prepare(
			`INSERT INTO inventory (player_id, item_id, quantity) VALUES (?, ?, ?)
			 ON CONFLICT (player_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
		)
		.bind(playerId, best.item.id, units)
		.run();

	return {
		units,
		spent,
		itemId: best.item.id,
		tier: best.item.tier ?? 1,
		capacity,
		quantity: units,
	};
}

/** The date is only used for the income catch-up when a dish is bought. */
export type RadarClock = number;
