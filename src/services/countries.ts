import { COUNTRY_MAX_INTEGRITY } from '../config';
import { findCountry, type CountryRow } from '../db';
import { conflict, notFound } from '../http/errors';
import { projectedIntegrity } from './economy';

export interface CountrySummary {
	id: string;
	name: string;
	nameFa: string;
	flag: string;
	ownerId: string | null;
	ownerName: string | null;
	integrity: number;
	maxIntegrity: number;
}

type CountryWithOwner = CountryRow & { owner_name: string | null };

function toSummary(row: CountryWithOwner, now: number): CountrySummary {
	return {
		id: row.id,
		name: row.name,
		nameFa: row.name_fa,
		flag: row.flag,
		ownerId: row.owner_id,
		ownerName: row.owner_name,
		integrity: projectedIntegrity(row, now),
		maxIntegrity: row.max_integrity,
	};
}

export async function listCountries(db: D1Database, now: number): Promise<CountrySummary[]> {
	const { results } = await db
		.prepare(
			`SELECT c.*, p.name AS owner_name
			 FROM countries c LEFT JOIN players p ON p.id = c.owner_id
			 ORDER BY c.name`,
		)
		.all<CountryWithOwner>();
	return results.map((row) => toSummary(row, now));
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
	return toSummary(row, now);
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
