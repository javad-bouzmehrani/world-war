import { optionalPlayer } from '../auth';
import { ApiError } from '../http/errors';
import type { RequestContext } from '../http/router';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { getCountrySummary, listCountries } from '../services/countries';
import { findPlayer } from '../db';
import { schemaHealth, signInHealth } from '../services/schema';

async function worldBody(c: RequestContext): Promise<Record<string, unknown>> {
	const player = await optionalPlayer(c);
	const countries = await listCountries(c.env.DB);
	return {
		me: player ? { id: player.id, name: player.name, countryId: player.capital_country_id } : null,
		countries,
		totals: {
			countries: countries.length,
			claimed: countries.filter((country) => country.ownerId).length,
		},
	};
}

export function registerPublicRoutes(router: Router): void {
	router.get('/api', () =>
		json({
			name: 'world-war',
			status: 'ok',
			message: 'یک کره، کشورها و استان‌ها. همه‌ی بازی روی همین صفحه است.',
		}),
	);

	router.get('/api/health', async (c) => {
		// Which tables and columns the code needs exist in this database. No secrets,
		// no rows: just the answer to "is the migration applied?" and "would a
		// returning commander get in?".
		const schema = await schemaHealth(c.env.DB);
		const signIn = schema.ok ? await signInHealth(c.env.DB) : null;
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

	router.get('/api/time', () => {
		const now = Math.floor(Date.now() / 1000);
		return json({ now, iso: new Date(now * 1000).toISOString() });
	});

	/** The commander at the wheel, with the countries carrying their colour. */
	router.get('/api/me', async (c) => {
		const player = await optionalPlayer(c);
		if (!player) throw new ApiError(401, 'unauthorized', 'Not signed in');
		const countries = await listCountries(c.env.DB);
		const mine = countries.filter((country) => country.ownerId === player.id);
		return json({
			player: { id: player.id, name: player.name, countryId: player.capital_country_id },
			countries: mine,
		});
	});

	/** The whole game: every country, its owner, and the commander at the wheel. */
	router.get('/api/world', async (c) => json(await worldBody(c)));

	router.get('/api/countries', async (c) => {
		return json({ countries: await listCountries(c.env.DB) });
	});

	router.get('/api/countries/:id', async (c) => {
		return json(await getCountrySummary(c.env.DB, c.params.id));
	});

	/** Take a country nobody holds yet. The update is conditional, so no double claim. */
	router.post('/api/world/claim', async (c) => {
		const player = await optionalPlayer(c);
		if (!player) {
			return json({ error: 'unauthorized', message: 'برای تصرف کشور اول وارد شو' }, { status: 401 });
		}
		const body = (c.body ?? {}) as { countryId?: unknown };
		const countryId = typeof body.countryId === 'string' ? body.countryId.trim() : '';
		if (!countryId) {
			return json({ error: 'bad_request', message: 'کشور را مشخص کن' }, { status: 400 });
		}
		const claim = await c.env.DB.prepare(
			"UPDATE countries SET owner_id = ? WHERE id = ? AND owner_id IS NULL AND selectable = 1 AND instr(id, '.') = 0"
		)
			.bind(player.id, countryId)
			.run();
		if (claim.meta.changes === 0) {
			return json({ error: 'conflict', message: 'این کشور مالک دارد یا وجود ندارد' }, { status: 409 });
		}
		const current = await findPlayer(c.env.DB, player.id);
		if (current) {
			await c.env.DB.prepare('UPDATE players SET capital_country_id = ? WHERE id = ? AND capital_country_id IS NULL')
				.bind(countryId, player.id)
				.run();
		}
		return json(await worldBody(c));
	});
}
