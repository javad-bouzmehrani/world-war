import type { Router } from '../http/router';
import { GLOBE_COUNTRIES } from '../ui/globe-data';

/**
 * Outlines for the globe. The shapes never change between deploys, so the
 * browser may keep them for a week instead of re-downloading them per visit.
 */
export function registerGlobeRoutes(router: Router): void {
	router.get('/api/globe', () => {
		return new Response(JSON.stringify({ countries: GLOBE_COUNTRIES }), {
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Cache-Control': 'public, max-age=604800',
			},
		});
	});
}
