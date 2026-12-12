/**
 * Industry. What a country pulls out of its ground, what the world pays for it,
 * the lines that turn money into hardware, and the research that makes that
 * hardware better than the enemy's.
 */

import {
	COMMODITY_BASE_PER_MILLION,
	COMMODITY_ELASTICITY,
	COMMODITY_EXPORT_PER_DAY,
	COMMODITY_HOLDING_MAX,
	COMMODITY_PRICE_DRIFT,
	COMMODITY_PRICE_MAX_RATIO,
	COMMODITY_PRICE_MIN_RATIO,
	COMMODITY_PRICE_SHOCK_MAX,
	COMMODITY_PRICE_SHOCK_MIN,
	COMMODITY_TRADE_FEE_PCT,
	PRODUCTION_LINE_MAX,
	PRODUCTION_LINE_RATE_PER_DAY,
	PRODUCTION_UNIT_COST,
	PRODUCTION_UNIT_INPUTS,
	RADAR_SATELLITE_TECH,
	RESEARCH_TECH_COST_PER_DAY,
	RESEARCH_TECH_DAYS,
	SECONDS_PER_DAY,
	getItem,
} from '../config';
import type { PlayerRow } from '../db';
import { baseCountryId } from '../country-ids';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { activeNews, commodityShockPct } from './news';
import { FACTORY_COMMODITIES } from '../factories';
import { peopleOf } from './people';
import { servicesFor } from './infrastructure';
import { profileOfCountry, type CountryProfile } from './profiles';

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export interface CommodityDefinition {
	id: string;
	nameFa: string;
	basePrice: number;
	/** Countries whose ground is famous for it. */
	producers: string[];
	/** What the climate of a country does to its output, as a multiplier. */
	climate: Record<string, number>;
}

export const COMMODITIES: CommodityDefinition[] = [
	{
		id: 'oil',
		nameFa: 'نفت',
		basePrice: 80,
		producers: ['saudi-arabia', 'russia', 'usa', 'iran', 'iraq', 'uae', 'kuwait', 'canada', 'venezuela', 'nigeria', 'norway'],
		climate: {},
	},
	{
		id: 'gas',
		nameFa: 'گاز طبیعی',
		basePrice: 40,
		producers: ['russia', 'qatar', 'iran', 'uae', 'saudi-arabia', 'usa', 'canada', 'australia', 'algeria', 'norway'],
		climate: {},
	},
	{
		id: 'wheat',
		nameFa: 'گندم',
		basePrice: 300,
		producers: [],
		climate: { temperate: 1.5, monsoon: 1.2, continental: 1.1, tropical: 0.8, arid: 0.3, desert: 0.1, polar: 0.05 },
	},
	{
		id: 'gold',
		nameFa: 'طلا',
		basePrice: 2400,
		producers: ['south-africa', 'australia', 'canada', 'russia', 'china', 'brazil', 'argentina', 'mexico', 'indonesia'],
		climate: {},
	},
	{
		id: 'rare-earth',
		nameFa: 'عناصر کمیاب',
		basePrice: 900,
		producers: ['china', 'usa', 'brazil', 'india', 'russia', 'australia', 'south-africa', 'vietnam', 'malaysia'],
		climate: {},
	},
	{
		id: 'rice',
		nameFa: 'برنج',
		basePrice: 400,
		producers: ['china', 'india', 'indonesia', 'vietnam', 'brazil', 'usa'],
		climate: { monsoon: 1.6, tropical: 1.3, temperate: 0.9, continental: 0.6, arid: 0.3, desert: 0.1, polar: 0.05 },
	},
	{
		id: 'barley',
		nameFa: 'جو',
		basePrice: 280,
		producers: ['russia', 'canada', 'australia', 'turkey', 'iran', 'argentina'],
		climate: { temperate: 1.4, continental: 1.3, arid: 0.9, monsoon: 0.8, tropical: 0.6, desert: 0.2, polar: 0.05 },
	},
	{
		id: 'diamond',
		nameFa: 'الماس',
		basePrice: 4_000,
		producers: ['russia', 'south-africa', 'australia', 'canada', 'brazil'],
		climate: {},
	},
	// The raw materials and the goods of the twenty factories, so the world
	// market prices them the same way it prices crude and grain.
	...FACTORY_COMMODITIES.map((commodity) => ({
		id: commodity.id,
		nameFa: commodity.nameFa,
		basePrice: commodity.basePrice,
		producers: [] as string[],
		climate: {} as Record<string, number>,
	})),
];

export const COMMODITY_BY_ID = new Map(COMMODITIES.map((commodity) => [commodity.id, commodity]));

/** What this country's soil and fields give it every day, per commodity. */
export function productionOf(profile: CountryProfile, population: number): Record<string, number> {
	return productionFrom(profile.countryId, profile.climate, population, profile.traitIds.includes('resource-rich'));
}

/** The same arithmetic from a single profile row, for the world survey. */
export function productionFrom(
	countryId: string,
	climate: string,
	population: number,
	resourceRich = false,
): Record<string, number> {
	const millions = Math.max(0.1, population / 1_000_000);
	const output: Record<string, number> = {};
	for (const commodity of COMMODITIES) {
		const perMillion = COMMODITY_BASE_PER_MILLION;
		const climateFactor = commodity.climate[climate] ?? 1;
		const famous = commodity.producers.includes(baseCountryId(countryId)) ? 4 : 0;
		const traitLift = resourceRich ? 1.5 : 1;
		const base =
			commodity.producers.length === 0
				? millions * perMillion * climateFactor * traitLift
				: (climateFactor * perMillion) / 4;
		output[commodity.id] = Math.round((base + famous) * 10) / 10;
	}
	return output;
}

interface CommodityRow {
	id: string;
	name_fa: string;
	base_price: number;
	price: number;
	supply: number;
	demand: number;
	updated_at: number;
}

export interface CommodityView {
	id: string;
	nameFa: string;
	basePrice: number;
	price: number;
	changePct: number;
	supply: number;
	demand: number;
	mineProduction: number;
	holding: number;
}

/** The world's books: what is being pulled out, what is being asked for, and the price. */
export async function tickCommodities(db: D1Database, now: number, force = false): Promise<void> {
	// Prices are a daily fact of life, not a per-request recalculation: an hour
	// between world surveys keeps every request cheap.
	if (!force) {
		const last = await db
			.prepare('SELECT MAX(updated_at) AS last FROM commodity_state')
			.first<{ last: number | null }>();
		if (last?.last && now - last.last < 3_600) return;
	}
	const news = await activeNews(db, now);
	const { results: countries } = await db
		.prepare('SELECT country_id AS id, population, climate FROM country_profiles')
		.all<{ id: string; population: number; climate: string }>();
	const totals = new Map<string, { supply: number; demand: number }>();
	for (const row of countries) {
		const output = productionFrom(row.id, row.climate, row.population);
		const demandPerHead = Math.max(1, row.population / 1_000_000) * 2;
		for (const commodity of COMMODITIES) {
			const entry = totals.get(commodity.id) ?? { supply: 0, demand: 0 };
			entry.supply += output[commodity.id] ?? 0;
			// Rich countries consume more of everything; oil and gas more than grain.
			entry.demand += demandPerHead * (commodity.id === 'oil' || commodity.id === 'gas' ? 1.2 : 1);
			totals.set(commodity.id, entry);
		}
	}

	const { results: existing } = await db.prepare('SELECT * FROM commodity_state').all<CommodityRow>();
	for (const commodity of COMMODITIES) {
		const total = totals.get(commodity.id) ?? { supply: 1, demand: 1 };
		const supply = Math.max(1, Math.round(total.supply));
		const demand = Math.max(1, Math.round(total.demand));
		const ratio = Math.pow(demand / supply, COMMODITY_ELASTICITY);
		const shock = commodityShockPct(news, commodity.id);
		const target =
			commodity.basePrice *
			clamp(ratio, COMMODITY_PRICE_MIN_RATIO, COMMODITY_PRICE_MAX_RATIO) *
			(1 + shock / 100);
		const bounded = clamp(target, commodity.basePrice * COMMODITY_PRICE_SHOCK_MIN, commodity.basePrice * COMMODITY_PRICE_SHOCK_MAX);
		// Prices walk toward the new equilibrium instead of jumping to it, so a
		// headline moves the market over a few hours the way a real one does.
		const current = existing.find((row) => row.id === commodity.id)?.price ?? commodity.basePrice;
		const price = Math.max(1, Math.round(current + (bounded - current) * COMMODITY_PRICE_DRIFT));
		const known = existing.some((row) => row.id === commodity.id);
		if (known) {
			await db
				.prepare('UPDATE commodity_state SET price = ?, supply = ?, demand = ?, updated_at = ? WHERE id = ?')
				.bind(price, supply, demand, now, commodity.id)
				.run();
		} else {
			await db
				.prepare(
					'INSERT INTO commodity_state (id, name_fa, base_price, price, supply, demand, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
				)
				.bind(commodity.id, commodity.nameFa, commodity.basePrice, price, supply, demand, now)
				.run();
		}
	}
}

async function priceRows(db: D1Database): Promise<CommodityRow[]> {
	const { results } = await db.prepare('SELECT * FROM commodity_state').all<CommodityRow>();
	return results;
}

export async function commodityMarket(db: D1Database, player: PlayerRow, now: number): Promise<CommodityView[]> {
	let rows = await priceRows(db);
	// A commodity added to the world after the books were opened must reach the
	// board at once, or nobody can trade the crop they just harvested.
	const missing = COMMODITIES.some((commodity) => !rows.some((row) => row.id === commodity.id));
	if (rows.length === 0 || missing) {
		await tickCommodities(db, now, true);
		rows = await priceRows(db);
	}
	const { results: holdings } = await db
		.prepare('SELECT commodity_id, quantity FROM commodity_holdings WHERE player_id = ?')
		.bind(player.id)
		.all<{ commodity_id: string; quantity: number }>();
	let mine: Record<string, number> = {};
	if (player.capital_country_id) {
		const profile = await profileOfCountry(db, player.capital_country_id);
		if (profile) {
			const people = await peopleOf(db, profile, now);
			mine = productionOf(profile, people.population);
		}
	}
	return rows.map((row) => ({
		id: row.id,
		nameFa: row.name_fa,
		basePrice: row.base_price,
		price: row.price,
		changePct: Math.round(((row.price - row.base_price) / row.base_price) * 1000) / 10,
		supply: row.supply,
		demand: row.demand,
		mineProduction: mine[row.id] ?? 0,
		holding: holdings.find((holding) => holding.commodity_id === row.id)?.quantity ?? 0,
	}));
}

export interface TradeResult {
	commodityId: string;
	kind: 'buy' | 'sell';
	quantity: number;
	unitPrice: number;
	total: number;
	holding: number;
}

/**
 * Retired: trades now only happen on the exchange, where another player is on
 * the other side (see services/exchange.ts). Kept out of the build on purpose.
 * @deprecated
 */
export async function trade(
	db: D1Database,
	player: PlayerRow,
	input: { commodityId: unknown; quantity: unknown; kind: unknown },
	now: number,
): Promise<TradeResult> {
	const commodityId = String(input.commodityId ?? '');
	const commodity = COMMODITY_BY_ID.get(commodityId);
	if (!commodity) throw badRequest(`Unknown commodity: ${commodityId}`);
	const quantity = Math.floor(Number(input.quantity ?? 0));
	if (!Number.isFinite(quantity) || quantity < 1) throw badRequest('`quantity` must be at least 1');
	const kind = String(input.kind ?? 'buy');
	if (kind !== 'buy' && kind !== 'sell') throw badRequest(`Unknown trade kind: ${kind}`);

	const rows = await priceRows(db);
	const row = rows.find((item) => item.id === commodityId);
	const unitPrice = row?.price ?? commodity.basePrice;
	const gross = unitPrice * quantity;
	const fee = Math.round((gross * COMMODITY_TRADE_FEE_PCT) / 100);

	const holding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();
	const held = holding?.quantity ?? 0;

	if (kind === 'buy') {
		const total = gross + fee;
		if (total > player.money) throw insufficientFunds('Not enough money for this purchase');
		if (held + quantity > COMMODITY_HOLDING_MAX) throw badRequest('Storage is full');
		await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(total, player.id).run();
		await db
			.prepare(
				`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, ?)
				 ON CONFLICT (player_id, commodity_id) DO UPDATE SET
					avg_price = CAST((avg_price * quantity + excluded.avg_price * excluded.quantity) / (quantity + excluded.quantity) AS INTEGER),
					quantity = quantity + excluded.quantity`,
			)
			.bind(player.id, commodityId, quantity, unitPrice)
			.run();
	} else {
		if (held < quantity) throw conflict('You do not hold that much');
		const total = Math.max(0, gross - fee);
		await db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(total, player.id).run();
		await db
			.prepare('UPDATE commodity_holdings SET quantity = quantity - ? WHERE player_id = ? AND commodity_id = ?')
			.bind(quantity, player.id, commodityId)
			.run();
	}

	// The deal itself is a force on the price: buying tightens, selling floods.
	const supply = Math.max(1, (row?.supply ?? 1) + (kind === 'sell' ? quantity : -quantity));
	const demand = Math.max(1, (row?.demand ?? 1) + (kind === 'buy' ? quantity : -quantity));
	const price = Math.round(
		commodity.basePrice *
			clamp(
				Math.pow(demand / supply, COMMODITY_ELASTICITY),
				COMMODITY_PRICE_MIN_RATIO,
				COMMODITY_PRICE_MAX_RATIO,
			),
	);
	await db
		.prepare('UPDATE commodity_state SET price = ?, supply = ?, demand = ?, updated_at = ? WHERE id = ?')
		.bind(price, supply, demand, now, commodityId)
		.run();
	await db
		.prepare(
			`INSERT INTO trade_deals (id, player_id, country_id, commodity_id, kind, quantity, unit_price, total, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			crypto.randomUUID(),
			player.id,
			player.capital_country_id ?? '',
			commodityId,
			kind,
			quantity,
			unitPrice,
			kind === 'buy' ? gross + fee : gross - fee,
			now,
		)
		.run();

	const after = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();
	return {
		commodityId,
		kind,
		quantity,
		unitPrice,
		total: kind === 'buy' ? gross + fee : gross - fee,
		holding: after?.quantity ?? 0,
	};
}

/** What the country earns every day just by owning its own ground. */
export async function exportIncomePerDay(
	db: D1Database,
	profile: CountryProfile,
	population: number,
): Promise<number> {
	const output = productionOf(profile, population);
	const rows = await priceRows(db);
	let total = 0;
	for (const commodity of COMMODITIES) {
		const row = rows.find((item) => item.id === commodity.id);
		const price = row ? row.price / commodity.basePrice : 1;
		total += (output[commodity.id] ?? 0) * COMMODITY_EXPORT_PER_DAY * Math.max(0.5, price);
	}
	return Math.round(total);
}

/** How often the ground pays out: fractions of a unit wait for the next window. */
export const EXTRACT_MIN_SECONDS = 300;

function parseCarry(raw: string | null): Record<string, number> {
	if (!raw) return {};
	try {
		const parsed = JSON.parse(raw) as Record<string, unknown>;
		const carry: Record<string, number> = {};
		for (const [id, value] of Object.entries(parsed)) {
			if (typeof value === 'number' && value > 0) carry[id] = value;
		}
		return carry;
	} catch {
		return {};
	}
}

/**
 * The country digs and harvests while the player is away. It runs on its own
 * clock and keeps a fraction of a unit for the next call, so neither a read
 * every few seconds nor a rounding costs the country its raw materials. The
 * output lands in the warehouse, where it can be sold or kept as a reserve.
 */
export async function tickExtraction(db: D1Database, player: PlayerRow, now: number): Promise<void> {
	if (!player.capital_country_id) return;
	const clock = await db
		.prepare('SELECT extract_ticked_at, extract_carry FROM players WHERE id = ?')
		.bind(player.id)
		.first<{ extract_ticked_at: number | null; extract_carry: string | null }>();
	const from = clock?.extract_ticked_at ?? player.last_income_at;
	const secondsClamped = clamp(now - from, 0, SECONDS_PER_DAY);
	if (secondsClamped < EXTRACT_MIN_SECONDS) return;
	const profile = await profileOfCountry(db, player.capital_country_id);
	if (!profile) return;
	const people = await peopleOf(db, profile, now);
	const output = productionOf(profile, people.population);
	// What the player's own mines and farms dig up on top of the country's
	// ground: each unit of a mine or farm adds its daily yield to the warehouse.
	const { results: works } = await db
		.prepare('SELECT item_id, quantity FROM inventory WHERE player_id = ? AND quantity > 0')
		.bind(player.id)
		.all<{ item_id: string; quantity: number }>();
	for (const row of works) {
		const item = getItem(row.item_id);
		if (!item?.yieldCommodity || !item.yieldUnits) continue;
		output[item.yieldCommodity] = (output[item.yieldCommodity] ?? 0) + item.yieldUnits * row.quantity;
	}
	// Without a standing refinery the crude stays in the ground: oil is only
	// stored once it has been refined, and a bombed refinery halves the flow.
	const refinery = (await servicesFor(db, profile.countryId)).oil;
	const dayShare = secondsClamped / SECONDS_PER_DAY;
	const carried = parseCarry(clock?.extract_carry ?? null);
	const left: Record<string, number> = {};
	const statements = [];
	for (const commodity of COMMODITIES) {
		const refined = commodity.id === 'oil' ? refinery : 1;
		const exact = (output[commodity.id] ?? 0) * dayShare * refined + (carried[commodity.id] ?? 0);
		const gained = Math.floor(exact);
		const rest = Math.round((exact - gained) * 1_000) / 1_000;
		if (rest > 0) left[commodity.id] = rest;
		if (gained < 1) continue;
		statements.push(
			db
				.prepare(
					`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, ?)
					 ON CONFLICT (player_id, commodity_id) DO UPDATE SET
						quantity = MIN(?, quantity + excluded.quantity)`,
				)
				.bind(player.id, commodity.id, gained, commodity.basePrice, COMMODITY_HOLDING_MAX),
		);
	}
	statements.push(
		db
			.prepare('UPDATE players SET extract_ticked_at = ?, extract_carry = ? WHERE id = ?')
			.bind(now, JSON.stringify(left), player.id),
	);
	await db.batch(statements);
}

// -------------------------------------------------------------- production

export interface LineInput {
	commodity: string;
	nameFa: string;
	/** Units of the commodity one unit of hardware eats. */
	units: number;
	/** What the warehouse holds right now. */
	have: number;
}

export interface LineView {
	id: string;
	itemId: string;
	nameFa: string;
	ratePerDay: number;
	progressPct: number;
	active: boolean;
	unitCost: number;
	inputs: LineInput[];
}

const COMMODITY_NAME_FA = new Map(COMMODITIES.map((commodity) => [commodity.id, commodity.nameFa]));

/** The warehouse stock of the given commodities, missing ones counting as none. */
async function stockOf(db: D1Database, playerId: string, ids: string[]): Promise<Map<string, number>> {
	const stock = new Map<string, number>();
	if (ids.length === 0) return stock;
	const holes = ids.map(() => '?').join(', ');
	const { results } = await db
		.prepare(`SELECT commodity_id, quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id IN (${holes})`)
		.bind(playerId, ...ids)
		.all<{ commodity_id: string; quantity: number }>();
	for (const row of results) stock.set(row.commodity_id, row.quantity ?? 0);
	return stock;
}

function inputView(itemId: string, stock: Map<string, number>): LineInput[] {
	return (PRODUCTION_UNIT_INPUTS[itemId] ?? []).map((need) => ({
		commodity: need.commodity,
		nameFa: COMMODITY_NAME_FA.get(need.commodity) ?? need.commodity,
		units: need.units,
		have: stock.get(need.commodity) ?? 0,
	}));
}

export async function buildLine(
	db: D1Database,
	player: PlayerRow,
	itemId: string,
	now: number,
): Promise<LineView> {
	const item = getItem(itemId);
	if (!item) throw notFound(`Unknown item: ${itemId}`);
	const rate = PRODUCTION_LINE_RATE_PER_DAY[itemId];
	if (!rate) throw badRequest(`${item.nameFa} cannot be built on a line`);
	const { count } = (await db
		.prepare('SELECT COUNT(*) AS count FROM production_lines WHERE player_id = ? AND active = 1')
		.bind(player.id)
		.first<{ count: number }>()) ?? { count: 0 };
	if ((count ?? 0) >= PRODUCTION_LINE_MAX) throw conflict(`You already run ${PRODUCTION_LINE_MAX} lines`);
	const setup = Math.round((PRODUCTION_UNIT_COST[itemId] ?? item.price) * 3);
	if (player.money < setup) throw insufficientFunds(`Setting up the line costs ${setup}`);
	await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(setup, player.id).run();
	const id = crypto.randomUUID();
	await db
		.prepare(
			'INSERT INTO production_lines (id, player_id, item_id, rate_per_day, progress_bp, active, created_at) VALUES (?, ?, ?, ?, 0, 1, ?)',
		)
		.bind(id, player.id, itemId, rate, now)
		.run();
	const needs = (PRODUCTION_UNIT_INPUTS[itemId] ?? []).map((need) => need.commodity);
	const stock = await stockOf(db, player.id, needs);
	return {
		id,
		itemId,
		nameFa: item.nameFa,
		ratePerDay: rate,
		progressPct: 0,
		active: true,
		unitCost: PRODUCTION_UNIT_COST[itemId] ?? 0,
		inputs: inputView(itemId, stock),
	};
}

export async function productionView(db: D1Database, player: PlayerRow): Promise<LineView[]> {
	const { results } = await db
		.prepare('SELECT * FROM production_lines WHERE player_id = ? ORDER BY created_at ASC')
		.bind(player.id)
		.all<{ id: string; item_id: string; rate_per_day: number; progress_bp: number; active: number }>();
	const needs = [...new Set(results.flatMap((row) => (PRODUCTION_UNIT_INPUTS[row.item_id] ?? []).map((need) => need.commodity)))];
	const stock = await stockOf(db, player.id, needs);
	return results.map((row) => ({
		id: row.id,
		itemId: row.item_id,
		nameFa: getItem(row.item_id)?.nameFa ?? row.item_id,
		ratePerDay: row.rate_per_day,
		progressPct: Math.round((row.progress_bp ?? 0) / 100),
		active: row.active === 1,
		unitCost: PRODUCTION_UNIT_COST[row.item_id] ?? 0,
		inputs: inputView(row.item_id, stock),
	}));
}

export interface ProductionRun {
	produced: { itemId: string; nameFa: string; quantity: number }[];
	cost: number;
}

/**
 * The lines run while the player is away. Each line fills up by its daily rate;
 * every time a whole unit is ready, money leaves the treasury and the steel,
 * explosives and parts leave the warehouse, and hardware lands in the inventory.
 * An empty treasury or a short warehouse simply pauses the line.
 */
export async function tickProduction(db: D1Database, player: PlayerRow, seconds: number, now: number): Promise<ProductionRun> {
	const run: ProductionRun = { produced: [], cost: 0 };
	const secondsClamped = clamp(seconds, 0, SECONDS_PER_DAY);
	if (secondsClamped < 1) return run;
	const { results } = await db
		.prepare('SELECT * FROM production_lines WHERE player_id = ? AND active = 1')
		.bind(player.id)
		.all<{ id: string; item_id: string; rate_per_day: number; progress_bp: number }>();
	// The lines run on factory floors: no factory standing, no goods made.
	const factory = player.capital_country_id ? (await servicesFor(db, player.capital_country_id)).goods : 0;
	if (factory <= 0) return run;
	const needs = [...new Set(results.flatMap((line) => (PRODUCTION_UNIT_INPUTS[line.item_id] ?? []).map((need) => need.commodity)))];
	const stock = await stockOf(db, player.id, needs);

	for (const line of results) {
		const gain = Math.round((line.rate_per_day * secondsClamped * 10000 * factory) / SECONDS_PER_DAY);
		let progress = (line.progress_bp ?? 0) + gain;
		let made = Math.floor(progress / 10000);
		if (made < 1) {
			await db.prepare('UPDATE production_lines SET progress_bp = ? WHERE id = ?').bind(progress, line.id).run();
			continue;
		}
		const unitCost = PRODUCTION_UNIT_COST[line.item_id] ?? 0;
		const affordable = unitCost > 0 ? Math.floor(player.money / unitCost) : made;
		// No steel, no missile: the warehouse caps the line just as the treasury does.
		const inputs = PRODUCTION_UNIT_INPUTS[line.item_id] ?? [];
		let buildable = made;
		for (const need of inputs) {
			buildable = Math.min(buildable, Math.floor((stock.get(need.commodity) ?? 0) / need.units));
		}
		const quantity = Math.min(made, Math.max(0, affordable), Math.max(0, buildable), 50);
		if (quantity < 1) {
			await db.prepare('UPDATE production_lines SET progress_bp = 10000 WHERE id = ?').bind(line.id).run();
			continue;
		}
		progress -= quantity * 10000;
		const cost = quantity * unitCost;
		const statements = [
			db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(cost, player.id),
			db
				.prepare(
					`INSERT INTO inventory (player_id, item_id, quantity) VALUES (?, ?, ?)
					 ON CONFLICT (player_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
				)
				.bind(player.id, line.item_id, quantity),
			db.prepare('UPDATE production_lines SET progress_bp = ? WHERE id = ?').bind(progress, line.id),
		];
		for (const need of inputs) {
			const used = need.units * quantity;
			stock.set(need.commodity, Math.max(0, (stock.get(need.commodity) ?? 0) - used));
			statements.push(
				db
					.prepare('UPDATE commodity_holdings SET quantity = MAX(0, quantity - ?) WHERE player_id = ? AND commodity_id = ?')
					.bind(used, player.id, need.commodity),
			);
		}
		await db.batch(statements);
		player.money -= cost;
		run.cost += cost;
		run.produced.push({ itemId: line.item_id, nameFa: getItem(line.item_id)?.nameFa ?? line.item_id, quantity });
	}
	return run;
}

// ---------------------------------------------------------------- research

export interface TechDefinition {
	id: string;
	nameFa: string;
	descFa: string;
	cost: number;
}

export const TECHS: TechDefinition[] = [
	{
		id: 'missile-guidance',
		nameFa: 'هدایت دقیق موشک',
		descFa: 'هر موشک ۲۰٪ آسیب بیشتر می‌زند.',
		cost: RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS,
	},
	{
		id: 'armor-plating',
		nameFa: 'زره کامپوزیت',
		descFa: 'تانک‌ها ۲۵٪ مقاوم‌تر می‌شوند.',
		cost: Math.round(RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS * 1.2),
	},
	{
		id: 'radar',
		nameFa: 'رادار آرایه فازی',
		descFa: 'پدافند ۱۵٪ بیشتر رهگیری می‌کند.',
		cost: RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS,
	},
	{
		id: 'logistics',
		nameFa: 'لجستیک نظامی',
		descFa: 'جریمهٔ فاصله در حمله نصف می‌شود.',
		cost: Math.round(RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS * 0.8),
	},
	{
		id: 'cyber-warfare',
		nameFa: 'جنگ سایبری',
		descFa: 'خرابکاری، عملیات روانی و دخالت انتخاباتی را باز می‌کند.',
		cost: Math.round(RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS * 1.5),
	},
	{
		id: 'war-economy',
		nameFa: 'اقتصاد جنگی',
		descFa: 'خطوط تولید ۳۰٪ سریع‌تر کار می‌کنند.',
		cost: Math.round(RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS * 1.1),
	},
	{
		id: RADAR_SATELLITE_TECH,
		nameFa: 'تصویربرداری مداری',
		descFa: 'خرید ماهوارهٔ رادار لکروس را باز می‌کند؛ راداری که انبارهای موشکی دشمن را از فضا پیدا می‌کند.',
		cost: Math.round(RESEARCH_TECH_COST_PER_DAY * RESEARCH_TECH_DAYS * 2),
	},
];

const TECHS_BY_ID = new Map(TECHS.map((tech) => [tech.id, tech]));

export interface ResearchView {
	id: string;
	nameFa: string;
	descFa: string;
	cost: number;
	progressPct: number;
	completed: boolean;
}

export async function researchView(db: D1Database, player: PlayerRow): Promise<ResearchView[]> {
	const { results } = await db
		.prepare('SELECT * FROM research WHERE player_id = ?')
		.bind(player.id)
		.all<{ tech_id: string; progress_bp: number; completed_at: number | null }>();
	return TECHS.map((tech) => {
		const row = results.find((item) => item.tech_id === tech.id);
		return {
			id: tech.id,
			nameFa: tech.nameFa,
			descFa: tech.descFa,
			cost: tech.cost,
			progressPct: row?.completed_at ? 100 : Math.round((row?.progress_bp ?? 0) / 100),
			completed: Boolean(row?.completed_at),
		};
	});
}

export async function startResearch(db: D1Database, player: PlayerRow, techId: string, now: number): Promise<ResearchView> {
	const tech = TECHS_BY_ID.get(techId);
	if (!tech) throw badRequest(`Unknown technology: ${techId}`);
	const existing = await db
		.prepare('SELECT completed_at FROM research WHERE player_id = ? AND tech_id = ?')
		.bind(player.id, techId)
		.first<{ completed_at: number | null }>();
	if (existing?.completed_at) throw conflict('This technology is already yours');
	if (existing) throw conflict('This research is already under way');
	await db
		.prepare('INSERT INTO research (player_id, tech_id, progress_bp, started_at) VALUES (?, ?, 0, ?)')
		.bind(player.id, techId, now)
		.run();
	const view = await researchView(db, player);
	return view.find((row) => row.id === techId) ?? view[0]!;
}

/**
 * Research burns money every day it runs. The programme pays for the work, and
 * a treasury that cannot pay simply makes no progress that day.
 */
export async function tickResearch(db: D1Database, player: PlayerRow, seconds: number, now: number): Promise<{ completed: string[]; cost: number }> {
	const result = { completed: [] as string[], cost: 0 };
	const secondsClamped = clamp(seconds, 0, SECONDS_PER_DAY);
	if (secondsClamped < 1) return result;
	const { results } = await db
		.prepare('SELECT * FROM research WHERE player_id = ? AND completed_at IS NULL')
		.bind(player.id)
		.all<{ tech_id: string; progress_bp: number }>();
	const bonus = await lawBonusFor(db, player);
	// Research is done in the universities: a country without one makes no
	// progress and pays nothing for work nobody can do.
	const university = player.capital_country_id ? (await servicesFor(db, player.capital_country_id)).research : 0;
	if (university <= 0) return result;
	for (const row of results) {
		const tech = TECHS_BY_ID.get(row.tech_id);
		if (!tech) continue;
		const dailyCost = RESEARCH_TECH_COST_PER_DAY;
		if (player.money < dailyCost) continue;
		await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(dailyCost, player.id).run();
		player.money -= dailyCost;
		result.cost += dailyCost;
		const speed = (1 + bonus / 100) * university;
		const gain = Math.round((secondsClamped / SECONDS_PER_DAY) * 10000 * speed);
		const progress = (row.progress_bp ?? 0) + gain;
		if (progress >= 10000) {
			await db
				.prepare('UPDATE research SET progress_bp = 10000, completed_at = ? WHERE player_id = ? AND tech_id = ?')
				.bind(now, player.id, row.tech_id)
				.run();
			result.completed.push(row.tech_id);
		} else {
			await db
				.prepare('UPDATE research SET progress_bp = ? WHERE player_id = ? AND tech_id = ?')
				.bind(progress, player.id, row.tech_id)
				.run();
		}
	}
	return result;
}

async function lawBonusFor(db: D1Database, player: PlayerRow): Promise<number> {
	if (!player.capital_country_id) return 0;
	const row = await db
		.prepare("SELECT effects_json FROM laws WHERE country_id = ? AND status = 'passed'")
		.bind(player.capital_country_id)
		.first<{ effects_json: string }>();
	if (!row) return 0;
	try {
		const effects = JSON.parse(row.effects_json) as { researchPct?: number };
		return effects.researchPct ?? 0;
	} catch {
		return 0;
	}
}

export interface ResearchBonus {
	missileDamagePct: number;
	armorPct: number;
	interceptionPct: number;
	logisticsPct: number;
	researchPct: number;
	completed: string[];
}

/** What the completed programmes do to every shot fired and every march made. */
export async function researchBonus(db: D1Database, playerId: string): Promise<ResearchBonus> {
	const { results } = await db
		.prepare('SELECT tech_id FROM research WHERE player_id = ? AND completed_at IS NOT NULL')
		.bind(playerId)
		.all<{ tech_id: string }>();
	const done = new Set(results.map((row) => row.tech_id));
	return {
		missileDamagePct: done.has('missile-guidance') ? 20 : 0,
		armorPct: done.has('armor-plating') ? 25 : 0,
		interceptionPct: done.has('radar') ? 15 : 0,
		logisticsPct: done.has('logistics') ? 50 : 0,
		researchPct: done.has('war-economy') ? 30 : 0,
		completed: [...done],
	};
}

/** The daily tick of the whole industrial base, for one player. */
export async function tickIndustry(
	db: D1Database,
	player: PlayerRow,
	seconds: number,
	now: number,
): Promise<{ production: ProductionRun; research: { completed: string[]; cost: number } }> {
	return {
		production: await tickProduction(db, player, seconds, now),
		research: await tickResearch(db, player, seconds, now),
	};
}
