import { describe, expect, test } from 'vitest';
import { api, buy, join, useFreshDatabase } from './helpers';

describe('missile silos', () => {
	useFreshDatabase();

	test('buying missiles digs silos of 50 automatically at secret points', async () => {
		const owner = await join('silo-owner', 'iran');
		const purchase = await buy(owner.token, 'missile_1', 50);
		expect(purchase.status).toBe(201);
		const sites = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		expect(sites.status).toBe(200);
		const silos = sites.body.silos as { id: string; mine: boolean; capacity: number; stored: number; lat: number; lon: number }[];
		expect(silos.length).toBe(1);
		for (const silo of silos) {
			expect(silo.capacity).toBe(50);
			expect(silo.mine).toBe(true);
			expect(silo.stored).toBe(50);
			expect(Math.abs(silo.lat)).toBeLessThanOrEqual(84);
			expect(Math.abs(silo.lon)).toBeLessThanOrEqual(180);
		}
	});

	test('an outsider without the radar satellite sees no silos', async () => {
		const owner = await join('silo-owner-2', 'brazil');
		await buy(owner.token, 'missile_1', 5);
		const stranger = await join('silo-stranger', 'japan');
		const sites = await api(`/api/countries/${owner.countryId}/sites`, { token: stranger.token });
		expect((sites.body.silos as unknown[]).length).toBe(0);
	});

	test('the radar satellite needs its research first', async () => {
		const stranger = await join('radar-owner', 'germany');
		const response = await api('/api/logistics/radar-satellite', { method: 'POST', body: {}, token: stranger.token });
		expect(response.status).toBe(400);
	});
});
