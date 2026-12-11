import { json } from '../http/responses';
import type { Router } from '../http/router';
import { optionalPlayer } from '../auth';
import { getCountrySummary, listCountries } from '../services/countries';
import { schemaHealth, signInHealth } from '../services/schema';

export function registerPublicRoutes(router: Router): void {
	router.get('/api', () =>
		json({
			name: 'world-war',
			status: 'ok',
			message: 'World War backend. Mobile clients talk to /api/*, the admin panel to /api/admin/*.',
		}),
	);

	router.get('/api/health', async (c) => {
		// Which tables and columns the code needs exist in this database. No secrets,
		// no rows: just the answer to "is the migration applied?" and "would a
		// returning commander get in?".
		const schema = await schemaHealth(c.env.DB);
		const signIn = schema.ok ? await signInHealth(c.env.DB, Math.floor(Date.now() / 1000)) : null;
		const degraded = !!signIn && signIn.broken.length > 0;
		return json(
			{
				status: schema.ok ? (degraded ? 'degraded' : 'ok') : 'db_not_migrated',
				time: Math.floor(Date.now() / 1000),
				schema,
				signIn,
			},
			{ status: schema.ok ? 200 : 503 },
		);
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
