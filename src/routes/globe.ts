import type { Router } from '../http/router';
import { COUNTRY_SEAMS, GROUPED_PROVINCES } from '../ui/province-groups';
import { MAP_COUNTRIES } from '../ui/map-countries';
import { encodeRing } from '../ui/ring-codec';

/**
 * Outlines for the globe. The shapes never change between deploys, so the
 * browser may keep them for a week instead of re-downloading them per visit.
 * Province rings go out delta+varint encoded — a third of the plain JSON, and
 * the client decodes them back to the exact same degrees.
 */
export function registerGlobeRoutes(router: Router): void {
	router.get('/api/globe', async (c) => {
		// Encoding 253 KB of rings is real CPU; the edge cache turns every repeat
		// visit into a lookup, so a crowded server does not re-encode per player.
		const cache = caches.default;
		const key = new Request(c.url.toString(), { method: 'GET' });
		const hit = await cache.match(key);
		if (hit) return hit;
		const encoded: Record<string, { name: string; rings: string[]; lines: string[] }[]> = {};
		for (const countryId of Object.keys(GROUPED_PROVINCES)) {
			encoded[countryId] = GROUPED_PROVINCES[countryId].map((province) => ({
				name: province.name,
				rings: province.rings.map((ring) => encodeRing(ring)),
				lines: (province.lines ?? []).map((ring) => encodeRing(ring)),
			}));
		}
		const response = new Response(
			JSON.stringify({
				countries: MAP_COUNTRIES,
				provinces: encoded,
				seams: Object.fromEntries(
					Object.keys(COUNTRY_SEAMS).map((countryId) => [
						countryId,
						COUNTRY_SEAMS[countryId].map((ring) => encodeRing(ring))
					])
				)
			}),
			{
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Cache-Control': 'public, max-age=604800',
			},
		});
		c.executionCtx.waitUntil(cache.put(key, response.clone()));
		return response;
	});
}
