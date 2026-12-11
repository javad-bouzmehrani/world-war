import { json } from '../http/responses';
import type { Router } from '../http/router';
import { optionalPlayer } from '../auth';
import { getCountrySummary, listCountries } from '../services/countries';

export function registerPublicRoutes(router: Router): void {
	router.get('/api', () =>
		json({
			name: 'world-war',
			status: 'ok',
			message: 'World War backend. Mobile clients talk to /api/*, the admin panel to /api/admin/*.',
		}),
	);

	router.get('/api/health', async (c) => {
		await c.env.DB.prepare('SELECT 1').first();
		return json({ status: 'ok', time: Math.floor(Date.now() / 1000) });
	});

	/** The world's clock: every strike, convoy and income figure is measured in it. */
	router.get('/api/time', () => {
		const now = Math.floor(Date.now() / 1000);
		return json({ now, iso: new Date(now * 1000).toISOString() });
	});

	router.get('/api/countries', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		// The catalogue on its own is the free world; a player inside a room sees
		// the map of that room only, never another game's countries.
		const player = await optionalPlayer(c);
		return json({ countries: await listCountries(c.env.DB, now, player?.room_id ?? null) });
	});

	router.get('/api/countries/:id', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		return json(await getCountrySummary(c.env.DB, c.params.id, now));
	});
}
