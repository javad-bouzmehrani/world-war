/**
 * Logistics. Freight does not teleport any more: a convoy leaves the seller's
 * warehouse, spends real time on the great-circle route between the two
 * countries at the speed its transport really has, and only pays out when it
 * lands. Ships are slow and swallow whole silos; trucks are quicker but cannot
 * cross water and cannot leave a landlocked country by sea at all; aircraft are
 * nearly instant and ruinously expensive. A satellite turns the globe from a
 * map into a radar: without one you watch only your own convoys.
 */

import {
	CARGO_MAX_ROUTE_KM,
	CARGO_MODE_BY_ID,
	CARGO_MODES,
	type CargoModeSpec,
	COMMODITY_TRADE_FEE_PCT,
	FIGHTERS_MAX,
	FIGHTER_WINDOW_SECONDS,
	LANDLOCKED_COUNTRIES,
	LAND_BORDERS,
	RADAR_SATELLITE_NAME,
	RADAR_SATELLITE_NAME_FA,
	RADAR_SATELLITE_PRICE,
	RECON_SATELLITE_NAME,
	RECON_SATELLITE_NAME_FA,
	RECON_SATELLITE_PRICE,
	SATELLITE_NAME_FA,
	SATELLITE_PRICE,
	CARGO_TIME_SCALE,
} from '../config';
import type { PlayerRow } from '../db';
import { worldOf } from '../country-ids';
import { conflict, insufficientFunds, notFound } from '../http/errors';
import { hasPort, seaRoute } from '../sea-route';
import { countryGeo } from './country-geo';
import { servicesFor } from './infrastructure';
import { COMMODITIES, COMMODITY_BY_ID } from './industry';

export type CargoMode = 'sea' | 'land' | 'air';

export interface GeoPoint {
	lat: number;
	lon: number;
}

/** Great-circle kilometres between two points on the globe. */
export function greatCircleKm(a: GeoPoint, b: GeoPoint): number {
	const rad = Math.PI / 180;
	const dLat = (b.lat - a.lat) * rad;
	const dLon = (b.lon - a.lon) * rad;
	const h =
		Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
	return Math.round(6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Countries whose shore a ship can reach. */
export function hasSeaAccess(countryId: string): boolean {
	return hasPort(countryId);
}

/** Can a truck drive from here to there without a ferry? */
export function landRouteExists(from: string, to: string): boolean {
	if (from === to) return false;
	const seen = new Set<string>([from]);
	const queue = [from];
	while (queue.length > 0) {
		const at = queue.shift() as string;
		for (const next of LAND_BORDERS[at] ?? []) {
			if (seen.has(next)) continue;
			if (next === to) return true;
			seen.add(next);
			queue.push(next);
		}
	}
	return false;
}

/** Roads bend: a land convoy drives about a third further than the straight line. */
const ROAD_FACTOR = 1.35;

export interface LegEstimate {
	mode: CargoMode;
	available: boolean;
	reasonFa: string | null;
	distanceKm: number;
	seconds: number;
	freight: number;
}

/** Everything the client needs to choose between the three ways of moving cargo. */
export function estimateLegs(from: string, to: string, pointFrom: GeoPoint, pointTo: GeoPoint, cargoValue: number): LegEstimate[] {
	const air = greatCircleKm(pointFrom, pointTo);
	const sea = seaRoute(from, to);
	return CARGO_MODES.map((mode) => {
		let distanceKm = mode.id === 'land' ? Math.round(air * ROAD_FACTOR) : air;
		let reasonFa: string | null = null;
		if (mode.id === 'sea') {
			if (!sea.ok) reasonFa = sea.reasonFa ?? 'کشور مبدأ یا مقصد به دریا راه ندارد.';
			else distanceKm = sea.distanceKm;
		}
		if (mode.id === 'land' && !landRouteExists(from, to)) reasonFa = 'مرز زمینی پیوسته‌ای بین این دو کشور نیست.';
		const freight = freightFor(mode, cargoValue, distanceKm);
		return {
			mode: mode.id,
			available: reasonFa === null,
			reasonFa,
			distanceKm,
			seconds: travelSeconds(mode, distanceKm),
			freight,
		};
	});
}

export function travelSeconds(mode: CargoModeSpec, distanceKm: number): number {
	return Math.max(1, Math.round((mode.handlingSeconds + distanceKm / mode.speedKmPerSecond) * CARGO_TIME_SCALE));
}

/**
 * Freight never outgrows the cargo: it is a share of the value that grows with
 * the route, so a long haul costs more without ever swallowing the whole deal.
 */
export function freightFor(mode: CargoModeSpec, cargoValue: number, distanceKm: number): number {
	const near = (cargoValue * mode.freightPct) / 100;
	const far = (cargoValue * mode.freightFarPct * Math.min(distanceKm, CARGO_MAX_ROUTE_KM)) / 1_000_000;
	return Math.max(mode.minFreight, Math.round(near + far));
}

export interface ModeView {
	id: CargoMode;
	nameFa: string;
	speedKmh: number;
	capacity: number;
	freightPct: number;
}

export function modeViews(): ModeView[] {
	return CARGO_MODES.map((mode) => ({
		id: mode.id,
		nameFa: mode.nameFa,
		// Back to life-sized units for the reader: the map speed is compressed.
		speedKmh: Math.round(mode.speedKmPerSecond * 3.6 * 60),
		capacity: mode.capacity,
		freightPct: mode.freightPct,
	}));
}

export type SatelliteKind = 'logistics' | 'recon' | 'radar-imaging';

export interface SatelliteView {
	kind: SatelliteKind;
	name: string;
	nameFa: string;
	owned: boolean;
	price: number;
	boughtAt: number | null;
}

/** Two birds are for sale: one watches cargo, one watches missiles. */
const SATELLITE_SPECS: Record<SatelliteKind, { name: string; nameFa: string; price: number }> = {
	logistics: { name: 'Logistics watch', nameFa: SATELLITE_NAME_FA, price: SATELLITE_PRICE },
	recon: { name: RECON_SATELLITE_NAME, nameFa: RECON_SATELLITE_NAME_FA, price: RECON_SATELLITE_PRICE },
	'radar-imaging': { name: RADAR_SATELLITE_NAME, nameFa: RADAR_SATELLITE_NAME_FA, price: RADAR_SATELLITE_PRICE },
};

/** The Lacrosse radar bird: priced like a national programme, gated by research. */
export function radarSatelliteView(): SatelliteView {
	return {
		kind: 'radar-imaging',
		name: RADAR_SATELLITE_NAME,
		nameFa: RADAR_SATELLITE_NAME_FA,
		owned: false,
		price: RADAR_SATELLITE_PRICE,
		boughtAt: null,
	};
}

export async function satelliteOf(db: D1Database, playerId: string, kind: SatelliteKind = 'logistics'): Promise<SatelliteView> {
	const row = await db
		.prepare('SELECT bought_at FROM satellites WHERE player_id = ? AND kind = ?')
		.bind(playerId, kind)
		.first<{ bought_at: number }>();
	const spec = SATELLITE_SPECS[kind];
	return { kind, ...spec, owned: row !== null && row !== undefined, boughtAt: row?.bought_at ?? null };
}

/** One satellite of each kind per player, wired to their own country. */
export async function buySatellite(
	db: D1Database,
	player: PlayerRow,
	now: number,
	kind: SatelliteKind = 'logistics',
): Promise<SatelliteView> {
	if (!player.capital_country_id) throw conflict('برای خرید ماهواره اول باید کشور داشته باشی.');
	const spec = SATELLITE_SPECS[kind];
	const existing = await satelliteOf(db, player.id, kind);
	if (existing.owned) throw conflict(kind === 'recon' ? 'ماهواره شناسایی داری.' : 'ماهواره داری.');
	if (player.money < spec.price) throw insufficientFunds('پول کافی برای خرید ماهواره نداری.');
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(spec.price, player.id).run();
	await db
		.prepare('INSERT INTO satellites (player_id, kind, country_id, bought_at) VALUES (?, ?, ?, ?)')
		.bind(player.id, kind, player.capital_country_id, now)
		.run();
	return { kind, ...spec, owned: true, boughtAt: now };
}

export interface ShipmentRow {
	id: string;
	seller_id: string;
	seller_name: string | null;
	from_country: string;
	to_country: string;
	commodity_id: string;
	quantity: number;
	mode: CargoMode;
	distance_km: number;
	value: number;
	freight: number;
	fee: number;
	buyer_id: string | null;
	trade_id: string | null;
	depart_at: number;
	arrive_at: number;
	status: 'transit' | 'arrived';
}

export interface ShipmentView {
	id: string;
	commodityId: string;
	commodityFa: string;
	quantity: number;
	mode: CargoMode;
	from: string;
	to: string;
	distanceKm: number;
	value: number;
	freight: number;
	departAt: number;
	arriveAt: number;
	progress: number;
	mine: boolean;
	inbound: boolean;
	sellerName: string | null;
	/** Sea lanes, [lon, lat], so the globe can draw a ship on water. */
	route?: [number, number][];
}

function toShipmentView(row: ShipmentRow, playerId: string, now: number): ShipmentView {
	const span = Math.max(1, row.arrive_at - row.depart_at);
	const progress = Math.min(1, Math.max(0, (now - row.depart_at) / span));
	return {
		id: row.id,
		commodityId: row.commodity_id,
		commodityFa: COMMODITY_BY_ID.get(row.commodity_id)?.nameFa ?? row.commodity_id,
		quantity: row.quantity,
		mode: row.mode,
		from: row.from_country,
		to: row.to_country,
		distanceKm: row.distance_km,
		value: row.value,
		freight: row.freight,
		departAt: row.depart_at,
		arriveAt: row.arrive_at,
		progress,
		mine: row.seller_id === playerId,
		inbound: row.buyer_id === playerId,
		sellerName: row.seller_name ?? null,
		route: row.mode === 'sea' ? seaRoute(row.from_country, row.to_country).points.map((point) => [point.lon, point.lat] as [number, number]) : undefined,
	};
}

export interface CargoQuote {
	leg: LegEstimate;
	pointFrom: GeoPoint;
	pointTo: GeoPoint;
}

/** Can this mode carry this cargo between the two countries, and what would it cost? */
export async function quoteCargo(
	db: D1Database,
	from: string,
	to: string,
	mode: CargoMode,
	cargoValue: number,
): Promise<CargoQuote | null> {
	const pointFrom = await countryPoint(db, from);
	const pointTo = await countryPoint(db, to);
	if (!pointFrom || !pointTo) return null;
	const leg = estimateLegs(from, to, pointFrom, pointTo, cargoValue).find((item) => item.mode === mode);
	if (!leg) return null;
	const closed = await facilityProblem(db, from, to, mode);
	if (closed) {
		leg.available = false;
		leg.reasonFa = closed;
	}
	return { leg, pointFrom, pointTo };
}

/**
 * Cargo moves only through the facilities that carry it: ships need a standing
 * port at both ends and aircraft a standing airport. A country whose harbours
 * have been bombed out is cut off from the sea entirely — for goods and armies
 * alike — until it rebuilds.
 */
export async function facilityProblem(
	db: D1Database,
	from: string,
	to: string,
	mode: CargoMode,
): Promise<string | null> {
	if (mode !== 'sea' && mode !== 'air') return null;
	const [origin, destination] = await Promise.all([servicesFor(db, from), servicesFor(db, to)]);
	if (mode === 'sea') {
		if (!origin.sea) return 'بندرهای کشور مبدأ از کار افتاده‌اند؛ هیچ کشتی بارگیری نمی‌کند.';
		if (!destination.sea) return 'بندرهای کشور مقصد از کار افتاده‌اند؛ هیچ کشتی پهلو نمی‌گیرد.';
	}
	if (!origin.air) return 'فرودگاه‌های کشور مبدأ از کار افتاده‌اند؛ هیچ پروازی بلند نمی‌شود.';
	if (!destination.air) return 'فرودگاه‌های کشور مقصد از کار افتاده‌اند؛ هیچ پروازی نمی‌نشیند.';
	return null;
}

export interface OpenShipmentInput {
	sellerId: string;
	buyerId: string;
	tradeId: string;
	from: string;
	to: string;
	commodityId: string;
	quantity: number;
	mode: CargoMode;
	unitPrice: number;
	freight: number;
	fee: number;
	distanceKm: number;
	seconds: number;
	now: number;
}

/**
 * Puts a matched trade on the road. Only the exchange calls this: cargo moves
 * because somebody sold something, never because a player told it to.
 */
export async function openShipment(
	db: D1Database,
	input: OpenShipmentInput,
): Promise<{ id: string; value: number; arriveAt: number }> {
	const id = crypto.randomUUID();
	const value = input.unitPrice * input.quantity;
	const arriveAt = input.now + input.seconds;
	await db
		.prepare(
			`INSERT INTO shipments (id, seller_id, buyer_id, trade_id, from_country, to_country, commodity_id, quantity,
				mode, distance_km, value, freight, fee, depart_at, arrive_at, status, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'transit', ?)`,
		)
		.bind(
			id,
			input.sellerId,
			input.buyerId,
			input.tradeId,
			input.from,
			input.to,
			input.commodityId,
			input.quantity,
			input.mode,
			input.distanceKm,
			value,
			input.freight,
			input.fee,
			input.now,
			arriveAt,
			input.now,
		)
		.run();
	return { id, value, arriveAt };
}

/**
 * Landing cargo settles the deal it came from: the buyer's warehouse fills and
 * the seller is paid out of the money held since the order was placed, less the
 * exchange fee and the freight. Cargo from before the exchange existed had no
 * buyer and simply paid its seller.
 */
export async function tickShipments(db: D1Database, now: number): Promise<void> {
	const { results } = await db
		.prepare("SELECT * FROM shipments WHERE status = 'transit' AND arrive_at <= ? LIMIT 50")
		.bind(now)
		.all<ShipmentRow>();
	for (const row of results) {
		const fee = row.fee || Math.round((row.value * COMMODITY_TRADE_FEE_PCT) / 100);
		const payout = Math.max(0, row.value - fee - (row.buyer_id ? row.freight : 0));
		if (row.buyer_id) {
			const unit = Math.round(row.value / Math.max(1, row.quantity));
			await db
				.prepare(
					`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, ?)
					 ON CONFLICT (player_id, commodity_id) DO UPDATE SET
						avg_price = CAST((avg_price * quantity + excluded.avg_price * excluded.quantity) / (quantity + excluded.quantity) AS INTEGER),
						quantity = quantity + excluded.quantity`,
				)
				.bind(row.buyer_id, row.commodity_id, row.quantity, unit)
				.run();
		}
		await db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(payout, row.seller_id).run();
		await db.prepare("UPDATE shipments SET status = 'arrived' WHERE id = ?").bind(row.id).run();
	}
}

export interface FighterView {
	id: string;
	from: string;
	to: string;
	launchedAt: number;
	durationSeconds: number;
}

/**
 * Aircraft over the front. Every strike in the last quarter of an hour keeps a
 * pair of fighters in the air between the attacker's country and the target;
 * the client flies them along a great circle without drawing the route.
 */
export async function fightersInAir(db: D1Database, now: number): Promise<FighterView[]> {
	const since = now - FIGHTER_WINDOW_SECONDS;
	const { results } = await db
		.prepare(
			`SELECT b.id AS id, b.created_at AS at, b.country_id AS target,
				(SELECT c.id FROM countries c WHERE c.owner_id = b.attacker_id ORDER BY c.id LIMIT 1) AS origin
			 FROM battles b WHERE b.created_at >= ?
			 ORDER BY b.created_at DESC LIMIT ?`,
		)
		.bind(since, FIGHTERS_MAX)
		.all<{ id: string; at: number; target: string; origin: string | null }>();
	const out: FighterView[] = [];
	for (const row of results) {
		if (!row.origin || !row.target || row.origin === row.target) continue;
		const fromPoint = await countryPoint(db, row.origin);
		const toPoint = await countryPoint(db, row.target);
		if (!fromPoint || !toPoint) continue;
		const air = CARGO_MODE_BY_ID.get('air') as CargoModeSpec;
		out.push({
			id: row.id,
			from: row.origin,
			to: row.target,
			launchedAt: row.at,
			durationSeconds: travelSeconds({ ...air, handlingSeconds: 0 }, greatCircleKm(fromPoint, toPoint)),
		});
	}
	return out;
}

export interface ProvinceView {
	id: string;
	nameFa: string;
	capital: boolean;
	occupiedBy: string | null;
	/** Real province seat, degrees; null when the seed never recorded one. */
	lat: number | null;
	lon: number | null;
}

export interface LogisticsView {
	now: number;
	satellite: SatelliteView;
	satellites: SatelliteView[];
	radarSatellite: SatelliteView;
	modes: ModeView[];
	shipments: ShipmentView[];
	fighters: FighterView[];
	provinces: Record<string, ProvinceView[]>;
	commodities: { id: string; nameFa: string; price: number }[];
	countries: { id: string; nameFa: string; flag: string; seaAccess: boolean; mine: boolean }[];
}

/**
 * Everything the globe's traffic layer needs. Provinces are always public; the
 * world's convoys and the fighters are not — those need a satellite, otherwise
 * a player only ever sees their own cargo.
 */
export async function logisticsView(db: D1Database, player: PlayerRow, now: number): Promise<LogisticsView> {
	// A room's map is its own: provinces and destinations never cross worlds.
	const world = player.capital_country_id ? worldOf(player.capital_country_id) : null;
	const provinceWhere = world === null ? "instr(country_id, '.') = 0" : "substr(country_id, 1, 5) = ? AND instr(country_id, '.') = 6";
	const countryWhere = world === null ? "instr(id, '.') = 0" : "substr(id, 1, 5) = ? AND instr(id, '.') = 6";
	const satellite = await satelliteOf(db, player.id, 'logistics');
	const satellites = [satellite, await satelliteOf(db, player.id, 'recon')];
	const radar = radarSatelliteView();
	const radarRow = await db
		.prepare("SELECT bought_at FROM satellites WHERE player_id = ? AND kind = 'radar-imaging'")
		.bind(player.id)
		.first<{ bought_at: number }>();
	radar.owned = radarRow !== null && radarRow !== undefined;
	radar.boughtAt = radarRow?.bought_at ?? null;

	const { results: shipments } = await db
		.prepare(
			`SELECT s.*, p.name AS seller_name FROM shipments s
			 LEFT JOIN players p ON p.id = s.seller_id
			 WHERE s.status = 'transit' AND (? = 1 OR s.seller_id = ? OR s.buyer_id = ?)
			 ORDER BY s.depart_at DESC LIMIT 120`,
		)
		.bind(satellite.owned ? 1 : 0, player.id, player.id)
		.all<ShipmentRow>();

	const { results: provinces } = await db
		.prepare(
			`SELECT country_id, id, name_fa, lat, lon, is_capital, occupied_by FROM country_provinces
			 WHERE ${provinceWhere}
			 ORDER BY country_id, weight DESC`,
		)
		.bind(...(world === null ? [] : [world]))
		.all<{ country_id: string; id: string; name_fa: string; lat: number | null; lon: number | null; is_capital: number; occupied_by: string | null }>();

	const grouped: Record<string, ProvinceView[]> = {};
	for (const row of provinces) {
		const list = grouped[row.country_id] ?? (grouped[row.country_id] = []);
		list.push({
			id: row.id,
			nameFa: row.name_fa,
			capital: row.is_capital === 1,
			occupiedBy: row.occupied_by,
			lat: row.lat,
			lon: row.lon,
		});
	}

	const { results: prices } = await db
		.prepare('SELECT id, price FROM commodity_state')
		.all<{ id: string; price: number }>();

	const { results: countryRows } = await db
		.prepare(`SELECT id, name_fa, flag FROM countries WHERE ${countryWhere} ORDER BY name_fa`)
		.bind(...(world === null ? [] : [world]))
		.all<{ id: string; name_fa: string; flag: string }>();

	return {
		now,
		satellite,
		satellites,
		radarSatellite: radar,
		modes: modeViews(),
		shipments: shipments.map((row) => toShipmentView(row, player.id, now)),
		fighters: satellite.owned ? await fightersInAir(db, now) : [],
		provinces: grouped,
		commodities: COMMODITIES.map((commodity) => ({
			id: commodity.id,
			nameFa: commodity.nameFa,
			price: prices.find((row) => row.id === commodity.id)?.price ?? commodity.basePrice,
		})),
		countries: countryRows.map((row) => ({
			id: row.id,
			nameFa: row.name_fa,
			flag: row.flag,
			seaAccess: hasSeaAccess(row.id),
			mine: row.id === player.capital_country_id,
		})),
	};
}

export async function countryPoint(db: D1Database, countryId: string): Promise<GeoPoint | null> {
	return countryGeo(db, countryId);
}
