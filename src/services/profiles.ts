/**
 * Reads the country sheets out of D1 and pairs them with their traits. The
 * profile row holds the real world facts; the traits themselves live in
 * country-traits.ts, so one query is enough to know everything a country gives
 * its owner.
 */

import type { CountryProfileRow, PlayerRow } from '../db';
import { countryTraitIds, findTrait, traitsOf, type CountryTrait } from '../country-traits';
import { effectsFromTraits, type Effects } from './country-effects';

export interface CountryProfile {
	countryId: string;
	areaKm2: number;
	population: number;
	climate: string;
	regime: string;
	gdpPerCapita: number;
	region: string;
	traitIds: string[];
	traits: CountryTrait[];
	effects: Effects;
}

function parseTraitIds(raw: string, countryId: string): string[] {
	try {
		const parsed: unknown = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			const ids = parsed.filter((id): id is string => typeof id === 'string' && Boolean(findTrait(id)));
			if (ids.length > 0) return ids;
		}
	} catch {
		// A malformed column falls back to the catalogue below.
	}
	return countryTraitIds(countryId);
}

export function toCountryProfile(row: CountryProfileRow): CountryProfile {
	const traitIds = parseTraitIds(row.traits, row.country_id);
	const traits = traitIds
		.map((id) => findTrait(id))
		.filter((trait): trait is CountryTrait => Boolean(trait));
	return {
		countryId: row.country_id,
		areaKm2: row.area_km2,
		population: row.population,
		climate: row.climate,
		regime: row.regime,
		gdpPerCapita: row.gdp_per_capita,
		region: row.region,
		traitIds,
		traits: traits.length > 0 ? traits : traitsOf(row.country_id),
		effects: effectsFromTraits(traits),
	};
}

export async function listProfiles(db: D1Database): Promise<Map<string, CountryProfile>> {
	const { results } = await db.prepare('SELECT * FROM country_profiles').all<CountryProfileRow>();
	const profiles = new Map<string, CountryProfile>();
	for (const row of results) profiles.set(row.country_id, toCountryProfile(row));
	return profiles;
}

export async function profileOfCountry(db: D1Database, countryId: string): Promise<CountryProfile | null> {
	const row = await db.prepare('SELECT * FROM country_profiles WHERE country_id = ?').bind(countryId).first<CountryProfileRow>();
	return row ? toCountryProfile(row) : null;
}

/** The sheet of the player's capital: the country whose people and traits they command. */
export async function capitalProfile(
	db: D1Database,
	player: Pick<PlayerRow, 'capital_country_id'>,
): Promise<CountryProfile | null> {
	if (!player.capital_country_id) return null;
	return profileOfCountry(db, player.capital_country_id);
}
