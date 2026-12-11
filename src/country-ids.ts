/**
 * Every room is a world of its own, and all worlds share the `countries` table.
 * A country inside a room is stored as `<room code>.<base id>` (`48213.iran`),
 * so every table that keys on a country id keeps working untouched. The sheet,
 * the border rings and the traits are still stored once, under the base id, and
 * are read through these helpers.
 */

export const WORLD_SEPARATOR = '.';

/** `48213.iran` → `iran`; a country of the free world comes back unchanged. */
export function baseCountryId(countryId: string): string {
	const at = countryId.indexOf(WORLD_SEPARATOR);
	return at === -1 ? countryId : countryId.slice(at + 1);
}

/** The room a country belongs to, or null for the free world. */
export function worldOf(countryId: string): string | null {
	const at = countryId.indexOf(WORLD_SEPARATOR);
	return at === -1 ? null : countryId.slice(0, at);
}

/** The id a base country takes inside a room. */
export function countryInWorld(world: string, country: string): string {
	return `${world}${WORLD_SEPARATOR}${country}`;
}

export function isRoomCountry(countryId: string): boolean {
	return countryId.includes(WORLD_SEPARATOR);
}

/**
 * SQL predicate for "a country of the free world", for the few queries that
 * mean the catalogue rather than one game.
 */
export const FREE_WORLD_ONLY = "instr(id, '.') = 0";
