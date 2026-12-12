import { describe, expect, it } from 'vitest';
import { api, freezeIncome, join, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('the state desk in one request', () => {
	it('carries every block the state tab used to fetch separately', async () => {
		const ali = await join('Ali', 'iran');
		await freezeIncome(ali.id);

		const dashboard = await api('/api/dashboard', { token: ali.token });
		expect(dashboard.status).toBe(200);
		expect(Object.keys(dashboard.body).sort()).toEqual([
			'bank',
			'blocs',
			'cyber',
			'demands',
			'diplomacy',
			'market',
			'parliament',
			'people',
			'tax',
		]);

		expect(dashboard.body.cyber.operations.length).toBeGreaterThan(0);
		expect(dashboard.body.people.country.id).toBe('iran');
		expect(dashboard.body.market.items.length).toBeGreaterThan(0);
		expect(Array.isArray(dashboard.body.blocs.blocs)).toBe(true);
		expect(dashboard.body.bank.money).toBeGreaterThan(0);
		expect(dashboard.body.tax).toBeTruthy();
		expect(dashboard.body.diplomacy.country).toBe('iran');
	});

	it('answers exactly what the single endpoints answer', async () => {
		const ali = await join('Ali', 'iran');
		await freezeIncome(ali.id);

		const dashboard = await api('/api/dashboard', { token: ali.token });
		const cyber = await api('/api/cyber', { token: ali.token });
		const bank = await api('/api/bank', { token: ali.token });
		const parliament = await api('/api/parliament', { token: ali.token });
		const people = await api('/api/people', { token: ali.token });
		const market = await api('/api/market', { token: ali.token });

		expect(dashboard.body.cyber).toEqual(cyber.body);
		expect(dashboard.body.bank.money).toBe(bank.body.money);
		expect(Object.keys(dashboard.body.parliament).sort()).toEqual(Object.keys(parliament.body).sort());
		expect(dashboard.body.people.population).toBe(people.body.population);
		expect(dashboard.body.market.items.length).toBe(market.body.items.length);
	});

	it('needs a signed-in commander', async () => {
		const response = await api('/api/dashboard');
		expect(response.status).toBe(401);
	});
});
