import type { AssetKind } from './war';

/**
 * The strategic map of a country. Every province carries a real point, and
 * every country holds ports, plants, hospitals and garrisons that a missile
 * can be aimed at by name.
 */
export interface SiteView {
	id: string;
	kind: AssetKind;
	nameFa: string;
	provinceId: string;
	provinceFa: string;
	lat: number;
	lon: number;
	health: number;
	destroyed: boolean;
}

interface SiteRow {
	id: string;
	kind: AssetKind;
	name_fa: string;
	province_id: string;
	province_fa: string | null;
	lat: number | null;
	lon: number | null;
	health: number;
	destroyed_at: number | null;
}

export async function sitesOf(db: D1Database, countryId: string): Promise<SiteView[]> {
	const { results } = await db
		.prepare(
			`SELECT a.id, a.kind, a.name_fa, a.province_id, p.name_fa AS province_fa, a.lat, a.lon, a.health, a.destroyed_at
			 FROM country_assets a
			 LEFT JOIN country_provinces p ON p.country_id = a.country_id AND p.id = a.province_id
			 WHERE a.country_id = ?
			 ORDER BY CASE a.kind WHEN 'capital' THEN 0 WHEN 'port' THEN 1 WHEN 'refinery' THEN 2 WHEN 'power-plant' THEN 3
			   WHEN 'airport' THEN 4 WHEN 'water' THEN 5 WHEN 'telecom' THEN 6 WHEN 'hospital' THEN 7 WHEN 'university' THEN 8
			   WHEN 'factory' THEN 9 WHEN 'dam' THEN 10 WHEN 'rail' THEN 11 ELSE 12 END, a.name_fa`,
		)
		.bind(countryId)
		.all<SiteRow>();

	return results.map((row) => ({
		id: row.id,
		kind: row.kind,
		nameFa: row.name_fa,
		provinceId: row.province_id,
		provinceFa: row.province_fa ?? row.province_id,
		lat: row.lat ?? 0,
		lon: row.lon ?? 0,
		health: row.health,
		destroyed: row.destroyed_at !== null,
	}));
}

export interface SiteSummary {
	centers: number;
	barracks: number;
	broken: number;
}

export function summariseSites(sites: SiteView[]): SiteSummary {
	return {
		centers: sites.filter((site) => site.kind !== 'barracks').length,
		barracks: sites.filter((site) => site.kind === 'barracks').length,
		broken: sites.filter((site) => site.destroyed || site.health <= 0).length,
	};
}
