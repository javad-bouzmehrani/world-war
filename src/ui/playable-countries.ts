/**
 * The twenty-five countries a commander can take. Everything else the globe
 * draws is ground: no name, no owner, not selectable. Kept in step with
 * migrations/0031_select_countries.sql — the database decides who may be
 * claimed, this list decides what the map colours and names.
 */
export const PLAYABLE_COUNTRY_IDS: readonly string[] = [
	'iran',
	'turkey',
	'saudi-arabia',
	'palestine',
	'egypt',
	'russia',
	'germany',
	'france',
	'italy',
	'united-kingdom',
	'spain',
	'poland',
	'ukraine',
	'united-states',
	'canada',
	'mexico',
	'brazil',
	'argentina',
	'china',
	'japan',
	'south-korea',
	'india',
	'pakistan',
	'australia',
	'south-africa'
];

export const PLAYABLE = new Set<string>(PLAYABLE_COUNTRY_IDS);
