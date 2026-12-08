import { json } from '../http/responses';
import type { Router } from '../http/router';
import { getCountrySummary, listCountries } from '../services/countries';

export function registerPublicRoutes(router: Router): void {
	router.get('/', () => new Response('Hello World!', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));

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

	router.get('/api/countries', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		return json({ countries: await listCountries(c.env.DB, now) });
	});

	router.get('/api/countries/:id', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		return json(await getCountrySummary(c.env.DB, c.params.id, now));
	});
}
