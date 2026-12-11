import { requireAdmin } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { optionalStringField, requireObject, stringField } from '../http/validate';
import { createCountry, slugify } from '../services/countries';

export function registerAdminRoutes(router: Router): void {
	router.post('/api/admin/countries', async (c) => {
		requireAdmin(c);
		const body = requireObject(c.body);
		const name = stringField(body, 'name', { min: 2, max: 60 });
		const nameFa = stringField(body, 'nameFa', { min: 1, max: 60 });
		const flag = optionalStringField(body, 'flag', { max: 8 }) ?? '';
		const id = optionalStringField(body, 'id', { min: 2, max: 40, pattern: /^[a-z0-9-]+$/ }) ?? slugify(name);
		const now = Math.floor(Date.now() / 1000);

		const country = await createCountry(c.env.DB, { id, name, nameFa, flag }, now);
		return json(country, { status: 201 });
	});

	router.get('/api/admin/overview', async (c) => {
		requireAdmin(c);
		const row = await c.env.DB.prepare(
			`SELECT
				(SELECT COUNT(*) FROM players) AS players,
				(SELECT COUNT(*) FROM countries) AS countries,
				(SELECT COUNT(*) FROM countries WHERE owner_id IS NOT NULL) AS owned_countries,
				(SELECT COUNT(*) FROM accounts WHERE player_id IS NOT NULL) AS accounts,
				(SELECT COUNT(*) FROM battles) AS battles`,
		).first<{ players: number; countries: number; owned_countries: number; accounts: number; battles: number }>();

		return json(row ?? { players: 0, countries: 0, owned_countries: 0, accounts: 0, battles: 0 });
	});
}
