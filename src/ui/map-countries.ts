/**
 * The map as the game draws it: the forty outlines it shipped with, minus the
 * ones folded into Palestine, plus Palestine itself. Land that is not one of
 * the twenty-five playable countries is still drawn — it is ground, with no
 * name and no owner — so the globe stays whole.
 */
import { GLOBE_COUNTRIES, type GlobeRings } from './globe-data';
import { PALESTINE_RINGS } from './palestine-data';

/** Outlines that no longer stand alone: their land is drawn with a neighbour. */
const FOLDED = new Set(['israel', 'iraq', 'qatar']);

export const MAP_COUNTRIES: Readonly<Record<string, GlobeRings>> = {
	...Object.fromEntries(Object.entries(GLOBE_COUNTRIES).filter(([id]) => !FOLDED.has(id))),
	palestine: PALESTINE_RINGS
};

/** Ids the map draws but nobody can pick: land, not a country. */
export const LAND_IDS: readonly string[] = Object.keys(GLOBE_COUNTRIES).filter((id) => FOLDED.has(id));
