import { describe, expect, it } from 'vitest';
import { admin, api, join, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('admin API', () => {
	it('refuses the admin routes without the admin token', async () => {
		const response = await api('/api/admin/referrals', {
			method: 'POST',
			body: { countryId: 'iran' },
		});
		expect(response.status).toBe(401);

		const wrong = await api('/api/admin/referrals', {
			method: 'POST',
			token: 'not-the-token',
			body: { countryId: 'iran' },
		});
		expect(wrong.status).toBe(401);
	});

	it('creates a referral code for a free country', async () => {
		const response = await admin('/api/admin/referrals', {
			method: 'POST',
			body: { countryId: 'brazil', note: 'for Alireza' },
		});

		expect(response.status).toBe(201);
		expect(response.body.code).toMatch(/^[A-Z0-9]{8}$/);
		expect(response.body.countryId).toBe('brazil');
		expect(response.body.countryNameFa).toBe('برزیل');
		expect(response.body.note).toBe('for Alireza');
		expect(response.body.usedBy).toBeNull();
	});

	it('refuses a country that is missing or already owned', async () => {
		expect(
			(await admin('/api/admin/referrals', { method: 'POST', body: { countryId: 'atlantis' } })).status,
		).toBe(404);

		await join('Owner', 'iran');
		expect((await admin('/api/admin/referrals', { method: 'POST', body: { countryId: 'iran' } })).status).toBe(409);
	});

	it('lists codes and marks the used ones', async () => {
		await join('Alireza', 'iran');

		const list = await admin('/api/admin/referrals');
		expect(list.status).toBe(200);
		expect(list.body.codes).toHaveLength(1);
		expect(list.body.codes[0].usedBy).toBeTruthy();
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

	it('accepts the owner panel code without the ADMIN_TOKEN secret', async () => {
		const response = await api('/api/admin/overview', { token: 'admin_000_worldwar' });
		expect(response.status).toBe(200);
		expect(response.body.countries).toBeGreaterThanOrEqual(39);

		const wrong = await api('/api/admin/overview', { token: 'admin_000_worldwar2' });
		expect(wrong.status).toBe(401);
	});
});
