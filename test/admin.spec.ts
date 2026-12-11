import { describe, expect, it } from 'vitest';
import { admin, api, join, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('admin API', () => {
	it('refuses the admin routes without the admin token', async () => {
		const response = await api('/api/admin/overview');
		expect(response.status).toBe(401);

		const wrong = await api('/api/admin/overview', { token: 'not-the-token' });
		expect(wrong.status).toBe(401);
	});

	it('has no referral-code routes any more', async () => {
		expect((await admin('/api/admin/referrals')).status).toBe(404);
		expect((await admin('/api/admin/referrals', { method: 'POST', body: { countryId: 'iran' } })).status).toBe(404);
	});

	it('adds a country to the map', async () => {
		const created = await admin('/api/admin/countries', {
			method: 'POST',
			body: { name: 'Persia', nameFa: 'پارس', flag: '🏛️' },
		});
		expect(created.status).toBe(201);
		expect(created.body.id).toBe('persia');

		const country = await api('/api/countries/persia');
		expect(country.status).toBe(200);
		expect(country.body.nameFa).toBe('پارس');

		const duplicate = await admin('/api/admin/countries', {
			method: 'POST',
			body: { name: 'Persia', nameFa: 'پارس' },
		});
		expect(duplicate.status).toBe(409);
	});

	it('summarises the game state for the dashboard', async () => {
		await join('Alireza', 'iran');

		const overview = await admin('/api/admin/overview');
		expect(overview.status).toBe(200);
		expect(overview.body.players).toBe(1);
		expect(overview.body.owned_countries).toBe(1);
		expect(overview.body.battles).toBe(0);
		expect(overview.body.countries).toBeGreaterThanOrEqual(39);
	});

	it('refuses the old built-in owner code', async () => {
		const response = await api('/api/admin/overview', { token: 'admin_000_worldwar' });
		expect(response.status).toBe(401);

		const wrong = await api('/api/admin/overview', { token: 'admin_000_worldwar2' });
		expect(wrong.status).toBe(401);
	});
});
