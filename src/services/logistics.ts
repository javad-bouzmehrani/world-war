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
	CARGO_MODE_BY_ID,
	CARGO_MODES,
	type CargoModeSpec,
	COMMODITY_TRADE_FEE_PCT,
	FIGHTERS_MAX,
	FIGHTER_WINDOW_SECONDS,
	LANDLOCKED_COUNTRIES,
	LAND_BORDERS,
	SATELLITE_PRICE,
	SHIPMENTS_IN_FLIGHT_MAX,
} from '../config';
import type { PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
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
	return !LANDLOCKED_COUNTRIES.includes(countryId);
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
	return CARGO_MODES.map((mode) => {
		const distanceKm = mode.id === 'land' ? Math.round(air * ROAD_FACTOR) : air;
		let reasonFa: string | null = null;
		if (mode.id === 'sea') {
			if (!hasSeaAccess(from)) reasonFa = 'کشور مبدأ به دریا راه ندارد.';
			else if (!hasSeaAccess(to)) reasonFa = 'کشور مقصد به دریا راه ندارد.';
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
	return Math.max(1, Math.round(mode.handlingSeconds + distanceKm / mode.speedKmPerSecond));
}

export function freightFor(mode: CargoModeSpec, cargoValue: number, distanceKm: number): number {
	const share = Math.round((cargoValue * mode.freightPct) / 100);
	const perKm = Math.round(distanceKm * mode.freightPerKm);
	return Math.max(mode.minFreight, share + perKm);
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

export interface SatelliteView {
	owned: boolean;
	price: number;
	boughtAt: number | null;
}

export async function satelliteOf(db: D1Database, playerId: string): Promise<SatelliteView> {
	const row = await db
		.prepare('SELECT bought_at FROM satellites WHERE player_id = ?')
		.bind(playerId)
		.first<{ bought_at: number }>();
	return { owned: row !== null && row !== undefined, price: SATELLITE_PRICE, boughtAt: row?.bought_at ?? null };
}

/** One satellite per player, wired to their own country. */
export async function buySatellite(db: D1Database, player: PlayerRow, now: number): Promise<SatelliteView> {
	if (!player.capital_country_id) throw conflict('برای خرید ماهواره اول باید کشور داشته باشی.');
	const existing = await satelliteOf(db, player.id);
	if (existing.owned) throw conflict('ماهواره داری.');
	if (player.money < SATELLITE_PRICE) throw insufficientFunds('پول کافی برای خرید ماهواره نداری.');
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(SATELLITE_PRICE, player.id).run();
	await db
		.prepare('INSERT INTO satellites (player_id, country_id, bought_at) VALUES (?, ?, ?)')
		.bind(player.id, player.capital_country_id, now)
		.run();
	return { owned: true, price: SATELLITE_PRICE, boughtAt: now };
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
	sellerName: string | null;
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
		sellerName: row.seller_name ?? null,
	};
}

export interface LaunchInput {
	commodityId: unknown;
	quantity: unknown;
	toCountryId: unknown;
	mode: unknown;
}

export interface LaunchResult {
	shipment: ShipmentView;
	money: number;
	holding: number;
}

/** Sends cargo abroad: the goods leave the warehouse now and the money lands with them. */
export async function launchShipment(
	db: D1Database,
	player: PlayerRow,
	input: LaunchInput,
	now: number,
): Promise<LaunchResult> {
	const from = player.capital_country_id;
	if (!from) throw conflict('برای تجارت اول باید کشور داشته باشی.');
	const commodityId = String(input.commodityId ?? '');
	const commodity = COMMODITY_BY_ID.get(commodityId);
	if (!commodity) throw badRequest(`Unknown commodity: ${commodityId}`);
	const to = String(input.toCountryId ?? '');
	if (!to) throw badRequest('`toCountryId` is required');
	if (to === from) throw badRequest('محموله باید به کشور دیگری برود.');
	const modeId = String(input.mode ?? 'sea') as CargoMode;
	const mode = CARGO_MODE_BY_ID.get(modeId);
	if (!mode) throw badRequest(`Unknown transport: ${modeId}`);

	const quantity = Math.floor(Number(input.quantity ?? 0));
	if (!Number.isFinite(quantity) || quantity < 1) throw badRequest('`quantity` must be at least 1');
	if (quantity > mode.capacity) throw badRequest(`${mode.nameFa} در هر سفر بیشتر از ${mode.capacity} واحد جا نمی‌دهد.`);

	const holding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();
	if ((holding?.quantity ?? 0) < quantity) throw conflict('این مقدار کالا در انبار نداری.');

	const inFlight = await db
		.prepare("SELECT COUNT(*) AS n FROM shipments WHERE seller_id = ? AND status = 'transit'")
		.bind(player.id)
		.first<{ n: number }>();
	if ((inFlight?.n ?? 0) >= SHIPMENTS_IN_FLIGHT_MAX) {
		throw conflict(`هم‌زمان بیشتر از ${SHIPMENTS_IN_FLIGHT_MAX} محموله در راه نمی‌شود.`);
	}

	const target = await db.prepare('SELECT id, name_fa FROM countries WHERE id = ?').bind(to).first<{ id: string; name_fa: string }>();
	if (!target) throw notFound(`Unknown country: ${to}`);

	const fromPoint = await countryPoint(db, from);
	const toPoint = await countryPoint(db, to);
	if (!fromPoint || !toPoint) throw badRequest('موقعیت جغرافیایی این کشورها ثبت نشده است.');

	const priceRow = await db
		.prepare('SELECT price FROM commodity_state WHERE id = ?')
		.bind(commodityId)
		.first<{ price: number }>();
	const unitPrice = priceRow?.price ?? commodity.basePrice;
	const value = unitPrice * quantity;
	const legs = estimateLegs(from, to, fromPoint, toPoint, value);
	const leg = legs.find((item) => item.mode === modeId);
	if (!leg) throw badRequest(`Unknown transport: ${modeId}`);
	if (!leg.available) throw conflict(leg.reasonFa ?? 'این مسیر با این وسیله در دسترس نیست.');
	if (leg.freight > player.money) throw insufficientFunds('کرایه این محموله را نداری.');

	const id = crypto.randomUUID();
	const arriveAt = now + leg.seconds;
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(leg.freight, player.id).run();
	await db
		.prepare('UPDATE commodity_holdings SET quantity = quantity - ? WHERE player_id = ? AND commodity_id = ?')
		.bind(quantity, player.id, commodityId)
		.run();
	await db
		.prepare(
			`INSERT INTO shipments (id, seller_id, from_country, to_country, commodity_id, quantity, mode,
				distance_km, value, freight, depart_at, arrive_at, status, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'transit', ?)`,
		)
		.bind(id, player.id, from, to, commodityId, quantity, modeId, leg.distanceKm, value, leg.freight, now, arriveAt, now)
		.run();

	const afterMoney = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	const afterHolding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();

	return {
		shipment: toShipmentView(
			{
				id,
				seller_id: player.id,
				seller_name: player.name,
				from_country: from,
				to_country: to,
				commodity_id: commodityId,
				quantity,
				mode: modeId,
				distance_km: leg.distanceKm,
				value,
				freight: leg.freight,
				depart_at: now,
				arrive_at: arriveAt,
				status: 'transit',
			},
			player.id,
			now,
		),
		money: afterMoney?.money ?? player.money - leg.freight,
		holding: afterHolding?.quantity ?? 0,
	};
}

/** Landing cargo pays the seller the destination price, less the market fee. */
export async function tickShipments(db: D1Database, now: number): Promise<void> {
	const { results } = await db
		.prepare("SELECT * FROM shipments WHERE status = 'transit' AND arrive_at <= ? LIMIT 50")
		.bind(now)
		.all<ShipmentRow>();
	for (const row of results) {
		const fee = Math.round((row.value * COMMODITY_TRADE_FEE_PCT) / 100);
		const payout = Math.max(0, row.value - fee);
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
}

export interface LogisticsView {
	now: number;
	satellite: SatelliteView;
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
	const satellite = await satelliteOf(db, player.id);

	const { results: shipments } = await db
		.prepare(
			`SELECT s.*, p.name AS seller_name FROM shipments s
			 LEFT JOIN players p ON p.id = s.seller_id
			 WHERE s.status = 'transit' AND (? = 1 OR s.seller_id = ?)
			 ORDER BY s.depart_at DESC LIMIT 120`,
		)
		.bind(satellite.owned ? 1 : 0, player.id)
		.all<ShipmentRow>();

	const { results: provinces } = await db
		.prepare(
			`SELECT country_id, id, name_fa, is_capital, occupied_by FROM country_provinces
			 ORDER BY country_id, weight DESC`,
		)
		.all<{ country_id: string; id: string; name_fa: string; is_capital: number; occupied_by: string | null }>();

	const grouped: Record<string, ProvinceView[]> = {};
	for (const row of provinces) {
		const list = grouped[row.country_id] ?? (grouped[row.country_id] = []);
		list.push({
			id: row.id,
			nameFa: row.name_fa,
			capital: row.is_capital === 1,
			occupiedBy: row.occupied_by,
		});
	}

	const { results: prices } = await db
		.prepare('SELECT id, price FROM commodity_state')
		.all<{ id: string; price: number }>();

	const { results: countryRows } = await db
		.prepare('SELECT id, name_fa, flag FROM countries ORDER BY name_fa')
		.all<{ id: string; name_fa: string; flag: string }>();

	return {
		now,
		satellite,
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
	const row = await db
		.prepare('SELECT lat, lon FROM country_geo WHERE country_id = ?')
		.bind(countryId)
		.first<{ lat: number; lon: number }>();
	if (!row) return null;
	return { lat: row.lat, lon: row.lon };
}
