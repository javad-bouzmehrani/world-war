/**
 * The utility network: water, power and gas laid across a country. Every level
 * of every network earns the treasury money and makes life better, so a ruler
 * who keeps upgrading sees both the income and the mood climb. Land is what
 * stops it — a level covers a fixed patch, so a small country tops out early
 * while a continent can go on building for a long time.
 */
import {
	UTILITY_AREA_PER_LEVEL,
	UTILITY_BASE_PRICE,
	UTILITY_INCOME_PER_LEVEL,
	UTILITY_KINDS,
	UTILITY_LABELS,
	UTILITY_MAX_LEVELS,
	UTILITY_MIN_LEVELS,
	UTILITY_MOOD_MAX,
	UTILITY_POP_REFERENCE,
	UTILITY_PRICE_GROWTH,
	type UtilityKind,
} from '../config';
import { baseCountryId } from '../country-ids';
import { conflict } from '../http/errors';
import type { CountryProfile } from './profiles';

export interface UtilityKindView {
	kind: UtilityKind;
	label: string;
	level: number;
	cap: number;
	/** What the next level costs, or null when the land no longer has room. */
	price: number | null;
	incomePerDay: number;
}

export interface UtilitySetup {
	kinds: UtilityKindView[];
	level: number;
	levelCap: number;
	incomePerDay: number;
	mood: number;
}

interface GridRow {
	water: number;
	power: number;
	gas: number;
}

/** How many levels one network may reach on this much land. */
export function utilityCap(areaKm2: number): number {
	const room = Math.round((areaKm2 || 0) / UTILITY_AREA_PER_LEVEL) + UTILITY_MIN_LEVELS;
	return Math.max(UTILITY_MIN_LEVELS, Math.min(UTILITY_MAX_LEVELS, room));
}

/** A bigger population makes every line carry more, but not without limit. */
function populationFactor(population: number): number {
	const ratio = (population || 0) / UTILITY_POP_REFERENCE;
	return Math.max(0.35, Math.min(2.6, Math.sqrt(ratio)));
}

export function utilityPrice(level: number): number {
	return Math.round(UTILITY_BASE_PRICE * Math.pow(UTILITY_PRICE_GROWTH, level));
}

export function utilityIncome(level: number, population: number): number {
	return Math.round(level * UTILITY_INCOME_PER_LEVEL * populationFactor(population));
}

/** Mood points the network buys: full coverage everywhere gives the whole bonus. */
export function utilityMood(level: number, cap: number): number {
	if (cap <= 0) return 0;
	const share = level / (cap * UTILITY_KINDS.length);
	return Math.round(Math.min(1, share) * UTILITY_MOOD_MAX * 10) / 10;
}

async function readGrid(db: D1Database, countryId: string): Promise<GridRow> {
	const row = await db
		.prepare('SELECT water, power, gas FROM utility_grid WHERE country_id = ?')
		.bind(countryId)
		.first<GridRow>();
	return { water: row?.water ?? 0, power: row?.power ?? 0, gas: row?.gas ?? 0 };
}

function setupOf(profile: CountryProfile, grid: GridRow): UtilitySetup {
	const cap = utilityCap(profile.areaKm2);
	const population = profile.population;
	const kinds = UTILITY_KINDS.map((kind) => {
		const level = grid[kind];
		return {
			kind,
			label: UTILITY_LABELS[kind],
			level,
			cap,
			price: level >= cap ? null : utilityPrice(level),
			incomePerDay: utilityIncome(level, population),
		};
	});
	const level = kinds.reduce((sum, row) => sum + row.level, 0);
	return {
		kinds,
		level,
		levelCap: cap * UTILITY_KINDS.length,
		incomePerDay: utilityIncome(level, population),
		mood: utilityMood(level, cap),
	};
}

/** What the network looks like for the country a player holds. */
export async function utilitySetup(db: D1Database, profile: CountryProfile): Promise<UtilitySetup> {
	return setupOf(profile, await readGrid(db, profile.countryId));
}

/** Income and mood the network brings a country on its own, for the daily books. */
export async function utilityEffects(
	db: D1Database,
	countryId: string,
): Promise<{ incomePerDay: number; mood: number }> {
	const profile = await db
		.prepare('SELECT area_km2 AS areaKm2, population FROM country_profiles WHERE country_id = ?')
		.bind(baseCountryId(countryId))
		.first<{ areaKm2: number; population: number }>();
	if (!profile) return { incomePerDay: 0, mood: 0 };
	const grid = await readGrid(db, countryId);
	const level = grid.water + grid.power + grid.gas;
	const cap = utilityCap(profile.areaKm2);
	return { incomePerDay: utilityIncome(level, profile.population), mood: utilityMood(level, cap) };
}

/**
 * Laying one more level of a network. The caller has already collected the
 * money, so all that is left is the land's limit and the write.
 */
export async function upgradeUtility(
	db: D1Database,
	profile: CountryProfile,
	kind: UtilityKind,
	now: number,
): Promise<UtilitySetup> {
	const grid = await readGrid(db, profile.countryId);
	const cap = utilityCap(profile.areaKm2);
	if (grid[kind] >= cap) {
		throw conflict(`این کشور به سقف ${cap} سطح ${UTILITY_LABELS[kind]} رسیده است؛ زمین بیشتری ندارد.`);
	}
	const next = grid[kind] + 1;
	const after: GridRow = { ...grid, [kind]: next };
	await db
		.prepare(
			`INSERT INTO utility_grid (country_id, water, power, gas, built_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (country_id) DO UPDATE SET
			 	water = excluded.water, power = excluded.power, gas = excluded.gas, built_at = excluded.built_at`,
		)
		.bind(profile.countryId, after.water, after.power, after.gas, now)
		.run();
	return setupOf(profile, after);
}
