/**
 * The people of a country: how many are alive, how they feel, and what a war
 * costs them. Lives are kept in `country_people`; births and deaths follow a
 * country's wealth, mood drifts toward what its government is doing to it, and
 * every strike that lands kills civilians and the soldiers manning the lost
 * hardware. Everything here is deterministic: same inputs, same numbers.
 */

import {
	CIVILIAN_CASUALTY_SHARE,
	HAPPINESS_DRIFT_PER_DAY,
	HAPPINESS_REVOLT_AT,
	HAPPINESS_START,
	INFLATION_UNHAPPINESS_PER_100BP,
	MANPOWER_SHARE,
	MOOD_TRAUMA_FACTOR,
	PEOPLE_GROWTH_BP_PER_DAY,
	PEOPLE_MAX_GROWTH_BP_PER_DAY,
	PEOPLE_MIN_GROWTH_BP_PER_DAY,
	PEOPLE_WEALTH_GROWTH_WEIGHT,
	REVOLT_INTEGRITY_PER_DAY,
	SECONDS_PER_DAY,
	SOLDIERS_PER_DEFENSE,
	SOLDIERS_PER_TANK,
	TAX_RATE_DEFAULT_CENTS,
	TAX_UNHAPPINESS_PER_CENT,
} from '../config';
import type { NewsEffects } from '../news-catalogue';
import type { CountryProfile } from './profiles';

export interface CountryPeopleRow {
	country_id: string;
	population: number;
	happiness: number;
	casualties: number;
	refugees: number;
	population_at: number;
	mood_at: number;
}

export interface PeopleSnapshot {
	countryId: string;
	population: number;
	/** People gained or lost per day at the current mood and wealth. */
	growthPerDay: number;
	happiness: number;
	/** Where the mood is heading if nothing changes. */
	happinessTarget: number;
	casualties: number;
	refugees: number;
	/** Adults who can still be called up. */
	manpower: number;
}

/** Some regimes are simply easier to live under than others. */
const REGIME_MOOD: Record<string, number> = {
	'democracy': 8,
	'federal-democracy': 7,
	'constitutional-monarchy': 5,
	'republic': 3,
	'federal-republic': 3,
	'monarchy': 0,
	'emirate': 0,
	'theocracy': -3,
	'authoritarian': -6,
	'one-party': -4,
	'military-junta': -9,
};

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Births minus deaths, in basis points of the population per day. Richer
 * countries have fewer children; a happy country loses fewer people.
 */
export function growthBpPerDay(profile: CountryProfile, happiness: number): number {
	const wealth = Math.log10(Math.max(profile.gdpPerCapita, 100)) * PEOPLE_WEALTH_GROWTH_WEIGHT;
	const mood = (happiness - HAPPINESS_START) / 25;
	return clamp(
		Math.round(PEOPLE_GROWTH_BP_PER_DAY - wealth + mood),
		PEOPLE_MIN_GROWTH_BP_PER_DAY,
		PEOPLE_MAX_GROWTH_BP_PER_DAY,
	);
}

export function growthPerDay(profile: CountryProfile, population: number, happiness: number): number {
	return Math.round((population * growthBpPerDay(profile, happiness)) / 10_000);
}

/**
 * Where the mood is heading: the regime sets the ground, the tax collector and
 * the price level push it down, the headlines push it either way.
 */
export function happinessTarget(input: {
	profile: CountryProfile;
	taxRateCents: number;
	inflationBp: number;
	news?: NewsEffects;
}): number {
	const regime = REGIME_MOOD[input.profile.regime] ?? 0;
	const taxBurden = Math.max(0, input.taxRateCents - TAX_RATE_DEFAULT_CENTS) * TAX_UNHAPPINESS_PER_CENT;
	const inflation = (input.inflationBp / 100) * INFLATION_UNHAPPINESS_PER_100BP;
	return clamp(
		Math.round(HAPPINESS_START + regime - taxBurden - inflation + (input.news?.happinessPct ?? 0)),
		0,
		100,
	);
}

export function mobilization(population: number): number {
	return Math.round(population * MANPOWER_SHARE);
}

async function readPeople(db: D1Database, countryId: string): Promise<CountryPeopleRow | null> {
	return db.prepare('SELECT * FROM country_people WHERE country_id = ?').bind(countryId).first<CountryPeopleRow>();
}

/** The people of a country, seeded from its real-world sheet the first time it is asked. */
export async function peopleOf(db: D1Database, profile: CountryProfile, now: number): Promise<CountryPeopleRow> {
	const row = await readPeople(db, profile.countryId);
	if (row) return row;

	await db
		.prepare(
			`INSERT OR IGNORE INTO country_people (country_id, population, happiness, casualties, refugees, population_at, mood_at)
			 VALUES (?, ?, ?, 0, 0, ?, ?)`,
		)
		.bind(profile.countryId, profile.population, HAPPINESS_START, now, now)
		.run();

	const created = await readPeople(db, profile.countryId);
	if (!created) throw new Error(`Could not seed the people of ${profile.countryId}`);
	return created;
}

/**
 * The daily life of a country: births and deaths, and a mood that slowly moves
 * toward its target. A people pushed below the revolt line takes its anger out
 * on the country's integrity.
 */
export async function tickPeople(
	db: D1Database,
	input: {
		profile: CountryProfile;
		taxRateCents: number;
		inflationBp: number;
		news?: NewsEffects;
		now: number;
	},
): Promise<PeopleSnapshot> {
	const { profile, now } = input;
	const row = await peopleOf(db, profile, now);
	const target = happinessTarget({
		profile,
		taxRateCents: input.taxRateCents,
		inflationBp: input.inflationBp,
		news: input.news,
	});

	const elapsed = Math.max(0, now - row.population_at);
	let population = row.population;
	let happiness = row.happiness;
	let integrityHit = 0;

	if (elapsed >= 60) {
		const days = elapsed / SECONDS_PER_DAY;
		const growth = Math.round((population * growthBpPerDay(profile, happiness) * days) / 10_000);
		population = Math.max(1, population + growth);

		const drift = Math.max(1, Math.round(HAPPINESS_DRIFT_PER_DAY * days));
		const gap = target - happiness;
		happiness = clamp(happiness + Math.sign(gap) * Math.min(Math.abs(gap), drift), 0, 100);

		if (happiness < HAPPINESS_REVOLT_AT) {
			integrityHit = Math.round(REVOLT_INTEGRITY_PER_DAY * days);
		}
	}

	const statements: D1PreparedStatement[] = [];
	if (elapsed >= 60) {
		statements.push(
			db
				.prepare('UPDATE country_people SET population = ?, happiness = ?, population_at = ?, mood_at = ? WHERE country_id = ?')
				.bind(population, happiness, now, now, profile.countryId),
		);
	}
	if (integrityHit > 0) {
		// Starving, angry people stop holding the country together.
		statements.push(
			db
				.prepare('UPDATE countries SET integrity = MAX(0, integrity - ?), integrity_at = ? WHERE id = ?')
				.bind(integrityHit, now, profile.countryId),
		);
	}
	if (statements.length > 0) await db.batch(statements);

	return {
		countryId: profile.countryId,
		population,
		growthPerDay: growthPerDay(profile, population, happiness),
		happiness,
		happinessTarget: target,
		casualties: row.casualties,
		refugees: row.refugees,
		manpower: mobilization(population),
	};
}

export interface WarLosses {
	civilianDeaths: number;
	soldierDeaths: number;
	happiness: number;
	population: number;
}

/**
 * A strike that lands kills people as well as hardware: civilians in proportion
 * to the damage, and the crews of every tank and battery destroyed. The country
 * that buries its people also loses its mood.
 */
export async function recordWarLosses(
	db: D1Database,
	input: {
		profile: CountryProfile;
		damage: number;
		maxIntegrity: number;
		tanksLost: number;
		defensesLost: number;
		now: number;
	},
): Promise<WarLosses> {
	const { profile, now } = input;
	const row = await peopleOf(db, profile, now);
	const fraction = clamp(input.damage / Math.max(1, input.maxIntegrity), 0, 1);
	const civilianDeaths = Math.round(row.population * fraction * CIVILIAN_CASUALTY_SHARE);
	const soldierDeaths = input.tanksLost * SOLDIERS_PER_TANK + input.defensesLost * SOLDIERS_PER_DEFENSE;

	const dead = civilianDeaths + soldierDeaths;
	const population = Math.max(1, row.population - dead);
	const trauma = Math.round((dead / Math.max(1, row.population)) * MOOD_TRAUMA_FACTOR);
	const happiness = clamp(row.happiness - trauma, 0, 100);

	await db
		.prepare('UPDATE country_people SET population = ?, happiness = ?, casualties = casualties + ? WHERE country_id = ?')
		.bind(population, happiness, dead, profile.countryId)
		.run();

	return { civilianDeaths, soldierDeaths, happiness, population };
}

/**
 * People lost to something that is not a battle: an epidemic, an exodus, a
 * famine. `refugees` are people who left and may come back; the rest are dead.
 */
export async function losePeople(
	db: D1Database,
	input: { profile: CountryProfile; share: number; asRefugees: boolean; now: number },
): Promise<{ lost: number; population: number }> {
	const { profile, now } = input;
	const row = await peopleOf(db, profile, now);
	const lost = Math.max(0, Math.round(row.population * input.share));
	const population = Math.max(1, row.population - lost);

	await db
		.prepare(
			`UPDATE country_people SET population = ?, casualties = casualties + ?, refugees = refugees + ? WHERE country_id = ?`,
		)
		.bind(population, input.asRefugees ? 0 : lost, input.asRefugees ? lost : 0, profile.countryId)
		.run();

	return { lost, population };
}

export const peopleConfig = { SOLDIERS_PER_DEFENSE };
