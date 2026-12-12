/**
 * The map as the game draws it: the forty outlines it shipped with, minus the
 * ones folded into Palestine, plus Palestine itself. Land that is not one of
 * the twenty-five playable countries is still drawn — it is ground, with no
 * name and no owner — so the globe stays whole.
 */
import { GLOBE_COUNTRIES, type GlobeRings } from './globe-data';
import { PALESTINE_RINGS } from './palestine-data';
import { SOUTH_SEA_RINGS } from './south-sea-data';

/** Outlines that no longer stand alone: their area is part of Palestine now. */
const FOLDED = new Set(['israel', 'iraq']);

/** Id of the invented southern landmass: ground with parts, never a country. */
export const SOUTH_SEA_ID = 'south-sea';

export const MAP_COUNTRIES: Readonly<Record<string, GlobeRings>> = {
	...Object.fromEntries(Object.entries(GLOBE_COUNTRIES).filter(([id]) => !FOLDED.has(id))),
	palestine: PALESTINE_RINGS,
	[SOUTH_SEA_ID]: SOUTH_SEA_RINGS
};

/** Ids the map draws but nobody can pick: land, not a country. */
export const LAND_IDS: readonly string[] = Object.keys(GLOBE_COUNTRIES).filter((id) => FOLDED.has(id));
