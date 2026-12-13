/**
 * Provinces for the globe: the real first-level administrative divisions,
 * merged into game-sized parts because the raw 1,437 are a mesh of slivers.
 * A province smaller than a third of Iran joins the neighbour it borders, and
 * the border the two shared is gone, so a merged part reads as one shape.
 * The merge is done offline by `scripts/build-merged-provinces.mjs`.
 */
import { MERGED_PROVINCES } from './province-merged';
import type { ProvinceShape } from './province-data';
import { MAP_COUNTRIES } from './map-countries';

const grouped: Record<string, readonly ProvinceShape[]> = {};
for (const countryId of Object.keys(MAP_COUNTRIES)) {
	const parts = MERGED_PROVINCES[countryId];
	// A country Natural Earth has no division for (Palestine) is one part, so every
	// country on the ball has somewhere for a player to tap.
	grouped[countryId] = parts && parts.length ? parts : [{ name: countryId, rings: MAP_COUNTRIES[countryId] }];
}

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = grouped;

/** No seam is drawn separately: every part carries its own closed outline. */
export const COUNTRY_SEAMS: Readonly<Record<string, readonly (readonly number[])[]>> = {};

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
