/**
 * Provinces for the globe: the real first-level administrative divisions, the
 * shapes Natural Earth ships (1,461 regions across 40 countries). Every line a
 * player can tap between is a line that exists on the ground — no country is
 * sliced by a rule and no two neighbours are cut the same way. Built once per
 * isolate, not per request.
 */
import { GLOBE_PROVINCES, type ProvinceShape } from './province-data';
import { MAP_COUNTRIES } from './map-countries';

const grouped: Record<string, readonly ProvinceShape[]> = {};
for (const countryId of Object.keys(MAP_COUNTRIES)) {
	const provinces = GLOBE_PROVINCES[countryId];
	// A country Natural Earth has no division for (Palestine) is one part, so every
	// country on the ball has somewhere for a player to tap.
	grouped[countryId] =
		provinces && provinces.length
			? provinces
			: [{ name: countryId, rings: MAP_COUNTRIES[countryId] }];
}

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = grouped;

/** No seam is drawn separately: every province carries its own closed outline. */
export const COUNTRY_SEAMS: Readonly<Record<string, readonly (readonly number[])[]>> = {};

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
