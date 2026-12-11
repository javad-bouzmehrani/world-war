import { COUNTRY_MAX_INTEGRITY } from '../config';
import type { CountryTrait } from '../country-traits';
import { findCountry, type CountryRow } from '../db';
import { conflict, notFound } from '../http/errors';
import { NEUTRAL_EFFECTS, type Effects } from './country-effects';
import { projectedIntegrity } from './economy';
import { listProfiles, profileOfCountry, type CountryProfile } from './profiles';

export interface CountryProfileView {
	areaKm2: number;
	population: number;
	climate: string;
	regime: string;
	gdpPerCapita: number;
	region: string;
}

export interface CountrySummary {
	id: string;
	name: string;
	nameFa: string;
	flag: string;
	ownerId: string | null;
	ownerName: string | null;
	integrity: number;
	maxIntegrity: number;
	profile: CountryProfileView | null;
	traits: CountryTrait[];
	effects: Effects;
}

type CountryWithOwner = CountryRow & { owner_name: string | null };

export function toProfileView(profile: CountryProfile, population: number = profile.population): CountryProfileView {
	return {
		areaKm2: profile.areaKm2,
		population,
		climate: profile.climate,
		regime: profile.regime,
		gdpPerCapita: profile.gdpPerCapita,
		region: profile.region,
	};
}

function toSummary(row: CountryWithOwner, now: number, profile?: CountryProfile, population?: number): CountrySummary {
	return {
		id: row.id,
		name: row.name,
		nameFa: row.name_fa,
		flag: row.flag,
		ownerId: row.owner_id,
		ownerName: row.owner_name,
		integrity: projectedIntegrity(row, now, profile?.effects.regenPct ?? 0),
		maxIntegrity: row.max_integrity,
		profile: profile ? toProfileView(profile, population) : null,
		traits: profile?.traits ?? [],
		effects: profile?.effects ?? NEUTRAL_EFFECTS,
	};
}

/**
 * The same country with nothing decorative attached. Sign-in uses it when the
 * profile or the population row of the country cannot be read: the commander
 * still has a country, so the sign-in must not fail over a sheet of numbers.
 */
export function bareSummary(row: CountryRow, now: number): CountrySummary {
	return toSummary({ ...row, owner_name: null }, now);
}

/**
 * The map a viewer sees: the free world when they are not in a room, otherwise
 * the countries of that room only — never another game's map.
 */
export async function listCountries(db: D1Database, now: number, world: string | null = null): Promise<CountrySummary[]> {
	const where = world === null ? "instr(c.id, '.') = 0" : "substr(c.id, 1, 5) = ? AND instr(c.id, '.') = 6";
	const [{ results }, profiles, people] = await Promise.all([
		db
			.prepare(
				`SELECT c.*, p.name AS owner_name
				 FROM countries c LEFT JOIN players p ON p.id = c.owner_id
				 WHERE ${where}
				 ORDER BY c.name`,
			)
			.bind(...(world === null ? [] : [world]))
			.all<CountryWithOwner>(),
		listProfiles(db),
		db.prepare('SELECT country_id, population FROM country_people').all<{ country_id: string; population: number }>(),
	]);
	const live = new Map(people.results.map((row) => [row.country_id, row.population]));
	return results.map((row) => toSummary(row, now, profiles.get(row.id), live.get(row.id)));
}

export async function getCountrySummary(db: D1Database, countryId: string, now: number): Promise<CountrySummary> {
	const row = await db
		.prepare(
			`SELECT c.*, p.name AS owner_name
			 FROM countries c LEFT JOIN players p ON p.id = c.owner_id
			 WHERE c.id = ?`,
		)
		.bind(countryId)
		.first<CountryWithOwner>();
	if (!row) throw notFound('Country not found');
	const [profile, people] = await Promise.all([
		profileOfCountry(db, countryId),
		db.prepare('SELECT population FROM country_people WHERE country_id = ?').bind(countryId).first<{ population: number }>(),
	]);
	return toSummary(row, now, profile ?? undefined, people?.population);
}

export interface NewCountryInput {
	id: string;
	name: string;
	nameFa: string;
	flag: string;
}

export async function createCountry(db: D1Database, input: NewCountryInput, now: number): Promise<CountryRow> {
	const existing = await findCountry(db, input.id);
	if (existing) throw conflict('A country with this id already exists');

	await db
		.prepare(
			`INSERT INTO countries (id, name, name_fa, flag, owner_id, integrity, max_integrity, integrity_at)
			 VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`,
		)
		.bind(input.id, input.name, input.nameFa, input.flag, COUNTRY_MAX_INTEGRITY, COUNTRY_MAX_INTEGRITY, now)
		.run();

	const created = await findCountry(db, input.id);
	if (!created) throw conflict('Could not create the country');
	return created;
}

export function slugify(value: string): string {
	return value
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40);
}
