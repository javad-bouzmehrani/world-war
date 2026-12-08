/**
 * The world market and the inflation that sits on top of it.
 *
 * Every price is `catalogue price × demand/supply factor × (1 + inflation)`. A
 * purchase takes stock off the market and adds demand, so the next unit is more
 * expensive; the world keeps producing stock, so prices come back on their own.
 * Inflation is money printed against the money that already exists — World Bank
 * loans and unpaid salaries — and it fades as that money is absorbed.
 */

import {
	INFLATION_DECAY_BP_PER_DAY,
	INFLATION_MAX_BP,
	INFLATION_PRINT_FACTOR,
	MARKET_DAILY_SUPPLY,
	MARKET_DEMAND_HALF_LIFE_HOURS,
	MARKET_ELASTICITY,
	MARKET_MAX_RATIO,
	MARKET_MIN_RATIO,
	MARKET_TICK_SECONDS,
	SECONDS_PER_DAY,
	getItem,
} from '../config';
import { activeNews, worldInflationBp } from './news';

export interface MarketRow {
	item_id: string;
	price: number;
	supply: number;
	demand: number;
	updated_at: number;
}

export interface EconomyStateRow {
	id: number;
	inflation_bp: number;
	printed: number;
	money_supply: number;
	updated_at: number;
}

export interface MarketQuote {
	itemId: string;
	basePrice: number;
	price: number;
	supply: number;
	demand: number;
	changePct: number;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/** The price of one unit given how much of it the world has and how much it wants. */
export function priceFrom(basePrice: number, inflationBp: number, demand: number, supply: number): number {
	// A full shelf and no demand is the catalogue price; empty shelves and queued
	// buyers above it, and the ratio is what the market charges.
	const shortage = MARKET_DAILY_SUPPLY - supply + demand;
	const factor = clamp(1 + (MARKET_ELASTICITY * shortage) / MARKET_DAILY_SUPPLY, MARKET_MIN_RATIO, MARKET_MAX_RATIO);
	return Math.max(1, Math.round(basePrice * factor * (1 + inflationBp / 10_000)));
}

export async function economyState(db: D1Database): Promise<EconomyStateRow> {
	const row = await db.prepare('SELECT * FROM economy_state WHERE id = 1').first<EconomyStateRow>();
	if (row) return row;
	await db.prepare('INSERT OR IGNORE INTO economy_state (id, inflation_bp, printed, money_supply, updated_at) VALUES (1, 0, 0, 0, 0)').run();
	return { id: 1, inflation_bp: 0, printed: 0, money_supply: 0, updated_at: 0 };
}

/**
 * Moves the world forward: production refills the shelves, demand fades, prices
 * follow, and the printed money of the last minutes shows up as inflation. Runs
 * at most once a minute, whichever endpoint happens to call it first.
 */
export async function tickMarket(db: D1Database, now: number): Promise<EconomyStateRow> {
	const state = await economyState(db);
	// World news is a price shock on top of the money in circulation: it is added
	// when a price is stamped, never saved, so it leaves with the story.
	const newsBp = worldInflationBp(await activeNews(db, now));
	const withNews = clamp(state.inflation_bp + newsBp, 0, INFLATION_MAX_BP);
	const elapsed = now - state.updated_at;
	if (elapsed < MARKET_TICK_SECONDS) return { ...state, inflation_bp: withNews };

	const days = elapsed / SECONDS_PER_DAY;
	const hours = elapsed / 3600;

	const [{ results: rows }, { results: money }] = await Promise.all([
		db.prepare('SELECT * FROM market_prices').all<MarketRow>(),
		db.prepare('SELECT COALESCE(SUM(money), 0) AS total FROM players').all<{ total: number }>(),
	]);

	const moneySupply = money[0]?.total ?? 0;
	const printedShare = state.printed / Math.max(moneySupply, 1);
	const monetaryBp = clamp(
		state.inflation_bp - Math.round(INFLATION_DECAY_BP_PER_DAY * days) + Math.round(printedShare * 10_000 * INFLATION_PRINT_FACTOR),
		0,
		INFLATION_MAX_BP,
	);
	const inflationBp = clamp(monetaryBp + newsBp, 0, INFLATION_MAX_BP);

	const statements = rows.map((row) => {
		const supply = Math.min(MARKET_DAILY_SUPPLY, row.supply + MARKET_DAILY_SUPPLY * days);
		const demand = row.demand * Math.pow(0.5, hours / MARKET_DEMAND_HALF_LIFE_HOURS);
		const base = getItem(row.item_id)?.price ?? row.price;
		return db
			.prepare('UPDATE market_prices SET price = ?, supply = ?, demand = ?, updated_at = ? WHERE item_id = ?')
			.bind(priceFrom(base, inflationBp, demand, supply), supply, demand, now, row.item_id);
	});
	statements.push(
		db
			.prepare('UPDATE economy_state SET inflation_bp = ?, printed = 0, money_supply = ?, updated_at = ? WHERE id = 1')
			.bind(monetaryBp, moneySupply, now),
	);
	await db.batch(statements);

	return { ...state, inflation_bp: inflationBp, printed: 0, money_supply: moneySupply, updated_at: now };
}

/** A purchase takes stock off the shelf and lifts the price of the next unit at once. */
export async function recordPurchase(db: D1Database, itemId: string, quantity: number, now: number): Promise<void> {
	const row = await db.prepare('SELECT * FROM market_prices WHERE item_id = ?').bind(itemId).first<MarketRow>();
	if (!row) return;
	const state = await economyState(db);
	const supply = Math.max(0, row.supply - quantity);
	const demand = row.demand + quantity;
	const base = getItem(itemId)?.price ?? row.price;
	const inflation = clamp(state.inflation_bp + worldInflationBp(await activeNews(db, now)), 0, INFLATION_MAX_BP);
	await db
		.prepare('UPDATE market_prices SET price = ?, supply = ?, demand = ?, updated_at = ? WHERE item_id = ?')
		.bind(priceFrom(base, inflation, demand, supply), supply, demand, now, itemId)
		.run();
}

/** The current price of one item, ticking the market first. */
export async function priceOf(db: D1Database, itemId: string, now: number): Promise<number> {
	await tickMarket(db, now);
	const row = await db.prepare('SELECT price FROM market_prices WHERE item_id = ?').bind(itemId).first<{ price: number }>();
	return row?.price ?? getItem(itemId)?.price ?? 0;
}

/** The whole price list with the numbers behind it. */
export async function marketQuotes(db: D1Database, now: number): Promise<{ inflationBp: number; items: MarketQuote[] }> {
	const state = await tickMarket(db, now);
	const { results } = await db.prepare('SELECT * FROM market_prices ORDER BY item_id').all<MarketRow>();
	const items = results.map((row) => {
		const basePrice = getItem(row.item_id)?.price ?? row.price;
		return {
			itemId: row.item_id,
			basePrice,
			price: row.price,
			supply: Math.round(row.supply * 100) / 100,
			demand: Math.round(row.demand * 100) / 100,
			changePct: Math.round((row.price / basePrice - 1) * 100),
		};
	});
	return { inflationBp: state.inflation_bp, items };
}

/** New money entering the world: it becomes inflation on the next tick. */
export async function printMoney(db: D1Database, amount: number): Promise<void> {
	if (amount <= 0) return;
	await db.prepare('UPDATE economy_state SET printed = printed + ? WHERE id = 1').bind(Math.round(amount)).run();
}

export async function inflationBp(db: D1Database): Promise<number> {
	return (await economyState(db)).inflation_bp;
}
