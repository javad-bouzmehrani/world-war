import { requireAdmin } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { optionalStringField, requireObject, stringField } from '../http/validate';
import { createCountry, slugify } from '../services/countries';
import { createReferralCode, listReferralCodes } from '../services/referrals';

export function registerAdminRoutes(router: Router): void {
	router.post('/api/admin/referrals', async (c) => {
		requireAdmin(c);
		const body = requireObject(c.body);
		const countryId = stringField(body, 'countryId', { max: 64 });
		const note = optionalStringField(body, 'note', { max: 120 });
		const now = Math.floor(Date.now() / 1000);

		return json(await createReferralCode(c.env.DB, { countryId, note }, now), { status: 201 });
	});

	router.get('/api/admin/referrals', async (c) => {
		requireAdmin(c);
		return json({ codes: await listReferralCodes(c.env.DB) });
	});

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
				(SELECT COUNT(*) FROM referral_codes WHERE used_by IS NULL) AS open_referrals,
				(SELECT COUNT(*) FROM battles) AS battles`,
		).first<{ players: number; countries: number; owned_countries: number; open_referrals: number; battles: number }>();

		return json(row ?? { players: 0, countries: 0, owned_countries: 0, open_referrals: 0, battles: 0 });
	});
}
