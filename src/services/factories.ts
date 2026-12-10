/**
 * Factories. Every country already owns a handful of works among its important
 * centres; this decides what each one makes, how far its daily dial is turned,
 * and runs the whole set against the raw materials the country actually holds.
 *
 * The dial is in batches per day. A batch eats its recipe and yields its good,
 * so a player who turns the petrol refinery to ten burns 100 barrels of crude
 * and gets 1,000 litres of petrol back, and a country short of crude simply runs
 * fewer batches instead of inventing fuel.
 */

import { COMMODITY_HOLDING_MAX, SECONDS_PER_DAY } from '../config';import type { PlayerRow } from '../db';
import { badRequest, notFound } from '../http/errors';
import {
	FACTORY_TYPES,
	dailyInputs,
	dailyOutput,
	factoryTypeOf,
	type FactoryType,
	type RecipeLine,
} from '../factories';
import { COMMODITY_BY_ID } from './industry';

/** What a country is handed on the day its first factories open. */
const STARTER_STOCK = 400;

/** A factory with no dial of its own starts at this many batches a day. */
export const DEFAULT_BATCHES = 2;

/** How many factories one player's account runs in a single accrual. */
const FACTORY_LIMIT = 60;

/** One line of the build catalogue: a raw good and how much a batch eats. */
export interface CatalogueLine {
	id: string;
	nameFa: string;
	units: number;
}

/** Everything a player needs to choose which works to raise, before paying. */
export interface CatalogueEntry {
	id: string;
	nameFa: string;
	summaryFa: string;
	inputs: CatalogueLine[];
	output: CatalogueLine;
	maxBatchesPerDay: number;
	price: number;
}

function catalogueLine(line: RecipeLine): CatalogueLine {
	return {
		id: line.commodity,
		nameFa: COMMODITY_BY_ID.get(line.commodity)?.nameFa ?? line.commodity,
		units: line.units,
	};
}

export function factoryCatalogue(): CatalogueEntry[] {
	return FACTORY_TYPES.map((type) => ({
		id: type.id,
		nameFa: type.nameFa,
		summaryFa: type.summaryFa,
		inputs: type.inputs.map(catalogueLine),
		output: catalogueLine(type.output),
		maxBatchesPerDay: type.maxBatchesPerDay,
		price: type.price,
	}));
}

export interface FactoryInputView extends RecipeLine {
	nameFa: string;
	have: number;
}

export interface FactoryView {
	id: string;
	countryId: string;
	countryFa: string;
	siteFa: string;
	typeId: string;
	typeFa: string;
	summaryFa: string;
	batches: number;
	maxBatches: number;
	running: boolean;
	/** Why it is standing still, when it is. */
	blocked: string;
	inputs: FactoryInputView[];
	output: RecipeLine & { nameFa: string };
	health: number;
	destroyed: boolean;
}

interface FactoryRow {
	id: string;
	country_id: string;
	country_fa: string;
	name_fa: string;
	health: number;
	destroyed_at: number | null;
	factory_type: string | null;
	factory_batches: number;
	factory_progress: number;
}

function commodityName(id: string): string {
	return COMMODITY_BY_ID.get(id)?.nameFa ?? id;
}

/**
 * A stable type for a factory site: the same works always make the same thing,
 * and neighbouring countries do not all run the same industry.
 */
function typeForSite(assetId: string): FactoryType {
	let hash = 0;
	for (let i = 0; i < assetId.length; i += 1) hash = (hash * 31 + assetId.charCodeAt(i)) % 1_000_003;
	return FACTORY_TYPES[hash % FACTORY_TYPES.length] as FactoryType;
}

async function factoryRows(db: D1Database, player: PlayerRow): Promise<FactoryRow[]> {
	const { results } = await db
		.prepare(
			`SELECT a.id, a.country_id, c.name_fa AS country_fa, a.name_fa, a.health, a.destroyed_at,
			        a.factory_type, a.factory_batches, a.factory_progress
			   FROM country_assets a
			   JOIN countries c ON c.id = a.country_id
			  WHERE a.kind = 'factory' AND c.owner_id = ?
			  ORDER BY c.name_fa, a.name_fa
			  LIMIT ?`,
		)
		.bind(player.id, FACTORY_LIMIT)
		.all<FactoryRow>();
	return results ?? [];
}

/** Gives every factory that has no type yet one, and opens its dial a little. */
async function assignTypes(db: D1Database, rows: FactoryRow[]): Promise<FactoryRow[]> {
	for (const row of rows) {
		if (row.factory_type && factoryTypeOf(row.factory_type)) continue;
		const type = typeForSite(row.id);
		row.factory_type = type.id;
		if (row.factory_batches <= 0) row.factory_batches = DEFAULT_BATCHES;
		await db
			.prepare('UPDATE country_assets SET factory_type = ?, factory_batches = ? WHERE country_id = ? AND id = ?')
			.bind(type.id, row.factory_batches, row.country_id, row.id)
			.run();
	}
	return rows;
}

/**
 * The first time a country is read, its factories are stocked with the raw
 * materials their recipes need, so the initial works run from day one.
 */
async function ensureStarterStock(db: D1Database, player: PlayerRow, rows: FactoryRow[]): Promise<void> {
	const seeded = await db
		.prepare('SELECT factory_seeded_at FROM players WHERE id = ?')
		.bind(player.id)
		.first<{ factory_seeded_at: number | null }>();
	if (seeded?.factory_seeded_at) return;

	const wanted = new Set<string>();
	for (const row of rows) {
		const type = factoryTypeOf(row.factory_type ?? '');
		if (!type) continue;
		for (const line of type.inputs) wanted.add(line.commodity);
	}
	// A country with no works yet keeps the grant for the first one it builds.
	if (wanted.size === 0) return;
	for (const commodity of wanted) {
		await db
			.prepare(
				`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price)
				 VALUES (?, ?, ?, ?)
				 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
			)
			.bind(player.id, commodity, STARTER_STOCK, COMMODITY_BY_ID.get(commodity)?.basePrice ?? 0)
			.run();
	}
	await db
		.prepare('UPDATE players SET factory_seeded_at = ? WHERE id = ?')
		.bind(Math.floor(Date.now() / 1_000), player.id)
		.run();
}

async function holdingsOf(db: D1Database, playerId: string): Promise<Map<string, number>> {
	const { results } = await db
		.prepare('SELECT commodity_id, quantity FROM commodity_holdings WHERE player_id = ?')
		.bind(playerId)
		.all<{ commodity_id: string; quantity: number }>();
	const held = new Map<string, number>();
	for (const row of results ?? []) held.set(row.commodity_id, row.quantity);
	return held;
}

function viewOf(row: FactoryRow, type: FactoryType, held: Map<string, number>, batches: number): FactoryView {
	const inputs = dailyInputs(type, batches).map((line) => ({
		commodity: line.commodity,
		units: line.units,
		nameFa: commodityName(line.commodity),
		have: held.get(line.commodity) ?? 0,
	}));
	const output = { ...dailyOutput(type, batches), nameFa: commodityName(type.output.commodity) };
	const destroyed = row.destroyed_at !== null || row.health <= 0;
	let blocked = '';
	if (destroyed) blocked = 'این کارخانه از بین رفته و باید بازسازی شود.';
	else if (batches <= 0) blocked = 'دستگاه روی صفر است؛ نرخ روزانه را بالا ببر.';
	else {
		const short = inputs.find((line) => line.have < line.units);
		if (short) blocked = short.nameFa + ' کافی نیست.';
	}
	return {
		id: row.id,
		countryId: row.country_id,
		countryFa: row.country_fa,
		siteFa: row.name_fa,
		typeId: type.id,
		typeFa: type.nameFa,
		summaryFa: type.summaryFa,
		batches,
		maxBatches: type.maxBatchesPerDay,
		running: !blocked,
		blocked,
		inputs,
		output,
		health: row.health,
		destroyed,
	};
}

/** Every factory of the player's countries, with what a day of work costs. */
export async function factoriesOf(db: D1Database, player: PlayerRow): Promise<FactoryView[]> {
	const rows = await assignTypes(db, await factoryRows(db, player));
	await ensureStarterStock(db, player, rows);
	const held = await holdingsOf(db, player.id);
	const views: FactoryView[] = [];
	for (const row of rows) {
		const type = factoryTypeOf(row.factory_type ?? '');
		if (!type) continue;
		views.push(viewOf(row, type, held, row.factory_batches));
	}
	return views;
}

/** Turns one factory's dial. Zero stops it; the top is the works' own capacity. */
export async function setFactoryBatches(
	db: D1Database,
	player: PlayerRow,
	assetId: string,
	batches: number,
): Promise<FactoryView> {
	if (!Number.isInteger(batches) || batches < 0) throw badRequest('The dial must be a whole number of batches', { field: 'batches' });
	const row = await db
		.prepare(
			`SELECT a.id, a.country_id, c.name_fa AS country_fa, a.name_fa, a.health, a.destroyed_at,
			        a.factory_type, a.factory_batches, a.factory_progress
			   FROM country_assets a
			   JOIN countries c ON c.id = a.country_id
			  WHERE a.id = ? AND a.kind = 'factory' AND c.owner_id = ?
			  LIMIT 1`,
		)
		.bind(assetId, player.id)
		.first<FactoryRow>();
	if (!row) throw notFound('No such factory in your country');
	const type = factoryTypeOf(row.factory_type ?? '') ?? typeForSite(row.id);
	if (batches > type.maxBatchesPerDay) {
		throw badRequest(`This works can run at most ${type.maxBatchesPerDay} batches a day`, { field: 'batches' });
	}
	if (row.destroyed_at !== null || row.health <= 0) throw badRequest('A destroyed factory cannot be set to work');
	await db
		.prepare('UPDATE country_assets SET factory_type = ?, factory_batches = ? WHERE country_id = ? AND id = ?')
		.bind(type.id, batches, row.country_id, row.id)
		.run();
	row.factory_type = type.id;
	row.factory_batches = batches;
	const held = await holdingsOf(db, player.id);
	return viewOf(row, type, held, batches);
}

export interface FactoryRun {
	factories: number;
	batches: number;
	consumed: Record<string, number>;
	produced: Record<string, number>;
}

/**
 * The day's work at every factory: whole batches only, kept in a fraction of a
 * batch so a short tick is never lost, and never more than the country holds.
 */
export async function tickFactories(db: D1Database, player: PlayerRow, now: number): Promise<FactoryRun> {
	const empty: FactoryRun = { factories: 0, batches: 0, consumed: {}, produced: {} };
	const state = await db
		.prepare('SELECT factory_ticked_at FROM players WHERE id = ?')
		.bind(player.id)
		.first<{ factory_ticked_at: number | null }>();
	// One pass a minute is enough for a dial counted in days, and keeps every
	// read of the country from writing sixty factories' worth of rows.
	const from = state?.factory_ticked_at ?? player.last_income_at;
	const elapsedSeconds = Math.max(0, Math.min(SECONDS_PER_DAY, now - from));
	await db
		.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?')
		.bind(now, player.id)
		.run();
	if (elapsedSeconds <= 0) return empty;
	const rows = await assignTypes(db, await factoryRows(db, player));
	if (rows.length === 0) return empty;
	await ensureStarterStock(db, player, rows);

	const held = await holdingsOf(db, player.id);
	const share = Math.min(elapsedSeconds, SECONDS_PER_DAY) / SECONDS_PER_DAY;
	const run: FactoryRun = { factories: 0, batches: 0, consumed: {}, produced: {} };

	for (const row of rows) {
		const type = factoryTypeOf(row.factory_type ?? '');
		if (!type) continue;
		if (row.destroyed_at !== null || row.health <= 0) continue;
		const health = Math.max(0, Math.min(100, row.health)) / 100;
		const dial = Math.max(0, Math.min(type.maxBatchesPerDay, row.factory_batches));
		if (dial <= 0 || health <= 0) continue;

		const pending = Math.max(0, Math.min(1, row.factory_progress)) + dial * share * health;
		const whole = Math.floor(pending);
		const rest = pending - whole;
		if (whole <= 0) {
			await db
				.prepare('UPDATE country_assets SET factory_progress = ? WHERE country_id = ? AND id = ?')
				.bind(rest, row.country_id, row.id)
				.run();
			continue;
		}

		// The batch count is the smallest the stock allows: a factory short of
		// one input runs only the batches it can feed.
		const good = type.output.commodity;
		let batches = whole;
		for (const line of type.inputs) {
			const have = held.get(line.commodity) ?? 0;
			batches = Math.min(batches, Math.floor(have / line.units));
		}
		// A full warehouse stops the works instead of burning raw materials for
		// goods that would spill over the cap.
		const room = Math.max(0, COMMODITY_HOLDING_MAX - (held.get(good) ?? 0));
		batches = Math.min(batches, Math.floor(room / type.output.units));
		if (batches <= 0) {
			await db
				.prepare('UPDATE country_assets SET factory_progress = ? WHERE country_id = ? AND id = ?')
				.bind(Math.min(1, pending), row.country_id, row.id)
				.run();
			continue;
		}

		for (const line of type.inputs) {
			const used = line.units * batches;
			const left = Math.max(0, (held.get(line.commodity) ?? 0) - used);
			held.set(line.commodity, left);
			run.consumed[line.commodity] = (run.consumed[line.commodity] ?? 0) + used;
			await db
				.prepare('UPDATE commodity_holdings SET quantity = ? WHERE player_id = ? AND commodity_id = ?')
				.bind(left, player.id, line.commodity)
				.run();
		}

		const made = type.output.units * batches;
		const before = held.get(good) ?? 0;
		const after = Math.min(COMMODITY_HOLDING_MAX, before + made);
		held.set(good, after);
		run.produced[good] = (run.produced[good] ?? 0) + (after - before);
		await db
			.prepare(
				`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price)
				 VALUES (?, ?, ?, ?)
				 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = excluded.quantity`,
			)
			.bind(player.id, good, after, COMMODITY_BY_ID.get(good)?.basePrice ?? 0)
			.run();

		run.factories += 1;
		run.batches += batches;
		await db
			.prepare('UPDATE country_assets SET factory_progress = ? WHERE country_id = ? AND id = ?')
			.bind(Math.min(1, rest + (whole - batches)), row.country_id, row.id)
			.run();
	}

	return run;
}
