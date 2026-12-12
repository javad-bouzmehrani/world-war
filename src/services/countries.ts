/**
 * The map a viewer sees: every country on the globe with its owner and its real
 * world sheet. Countries and provinces are the whole of this game now, so there
 * is nothing here about money, industry or armies.
 */

import type { CountryTrait } from '../country-traits';
import type { CountryRow } from '../db';
import { notFound } from '../http/errors';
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
	profile: CountryProfileView | null;
	traits: CountryTrait[];
}

type CountryWithOwner = CountryRow & { owner_name: string | null };

export function toProfileView(profile: CountryProfile): CountryProfileView {
	return {
		areaKm2: profile.areaKm2,
		population: profile.population,
		climate: profile.climate,
		regime: profile.regime,
		gdpPerCapita: profile.gdpPerCapita,
		region: profile.region,
	};
}

function toSummary(row: CountryWithOwner, profile?: CountryProfile): CountrySummary {
	return {
		id: row.id,
		name: row.name,
		nameFa: row.name_fa,
		flag: row.flag,
		ownerId: row.owner_id,
		ownerName: row.owner_name,
		profile: profile ? toProfileView(profile) : null,
		traits: profile?.traits ?? [],
	};
}

/**
 * The same country with nothing decorative attached. Sign-in uses it when the
 * profile row cannot be read: the commander still has a country, so the sign-in
 * must not fail over a sheet of numbers.
 */
export function bareSummary(row: CountryRow): CountrySummary {
	return toSummary({ ...row, owner_name: null });
}

export async function listCountries(db: D1Database): Promise<CountrySummary[]> {
	const [{ results }, profiles] = await Promise.all([
		db
			.prepare(
				`SELECT c.*, p.name AS owner_name
				 FROM countries c LEFT JOIN players p ON p.id = c.owner_id
				 WHERE c.selectable = 1 AND instr(c.id, '.') = 0
				 ORDER BY c.name`,
			)
			.all<CountryWithOwner>(),
		listProfiles(db),
	]);
	return results.map((row) => toSummary(row, profiles.get(row.id)));
}

export async function getCountrySummary(db: D1Database, countryId: string): Promise<CountrySummary> {
	const row = await db
		.prepare(
			`SELECT c.*, p.name AS owner_name
			 FROM countries c LEFT JOIN players p ON p.id = c.owner_id
			 WHERE c.id = ? AND c.selectable = 1`,
		)
		.bind(countryId)
		.first<CountryWithOwner>();
	if (!row) throw notFound('Country not found');
	const profile = await profileOfCountry(db, countryId);
	return toSummary(row, profile ?? undefined);
}
