import type { Router } from '../http/router';
import { GLOBE_COUNTRIES } from '../ui/globe-data';
import { GLOBE_PROVINCES } from '../ui/province-data';
import { encodeRing } from '../ui/ring-codec';

/**
 * Outlines for the globe. The shapes never change between deploys, so the
 * browser may keep them for a week instead of re-downloading them per visit.
 * Province rings go out delta+varint encoded — a third of the plain JSON, and
 * the client decodes them back to the exact same degrees.
 */
export function registerGlobeRoutes(router: Router): void {
	router.get('/api/globe', () => {
		const encoded: Record<string, { name: string; rings: string[] }[]> = {};
		for (const countryId of Object.keys(GLOBE_PROVINCES)) {
			encoded[countryId] = GLOBE_PROVINCES[countryId].map((province) => ({
				name: province.name,
				rings: province.rings.map((ring) => encodeRing(ring)),
			}));
		}
		return new Response(JSON.stringify({ countries: GLOBE_COUNTRIES, provinces: encoded }), {
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Cache-Control': 'public, max-age=604800',
			},
		});
	});
}
