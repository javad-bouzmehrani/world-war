import { baseCountryId } from '../country-ids';
import { countryCenter, type GeoPoint } from '../geo';

/**
 * Where a country sits, whichever world it belongs to. `country_geo` holds one
 * row per base id, so `<room code>.<base id>` is looked up by its base id too;
 * when the sheet has no row at all, the country's own outline gives the middle.
 */
export async function countryGeo(db: D1Database, countryId: string): Promise<GeoPoint | null> {
	const base = baseCountryId(countryId);
	const row = await db
		.prepare('SELECT lat, lon FROM country_geo WHERE country_id IN (?, ?)')
		.bind(base, countryId)
		.first<GeoPoint>();
	if (row && Number.isFinite(row.lat) && Number.isFinite(row.lon)) return { lat: row.lat, lon: row.lon };
	return countryCenter(countryId);
}
