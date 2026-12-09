import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('strategic sites', () => {
	it('gives every country at least 20 centres and 10 barracks, all placed on the map', async () => {
		const { results } = await env.DB.prepare(
			`SELECT country_id,
			        SUM(CASE WHEN kind <> 'barracks' THEN 1 ELSE 0 END) AS centres,
			        SUM(CASE WHEN kind = 'barracks' THEN 1 ELSE 0 END) AS barracks,
			        SUM(CASE WHEN lat IS NULL OR lon IS NULL THEN 1 ELSE 0 END) AS unplaced
			 FROM country_assets GROUP BY country_id`,
		).all<{ country_id: string; centres: number; barracks: number; unplaced: number }>();

		expect(results).toHaveLength(40);
		for (const row of results) {
			expect(row.centres, `${row.country_id} centres`).toBeGreaterThanOrEqual(20);
			expect(row.barracks, `${row.country_id} barracks`).toBe(10);
			expect(row.unplaced, `${row.country_id} unplaced`).toBe(0);
		}
	});

	it('keeps every point inside legal coordinates', async () => {
		const { results } = await env.DB.prepare('SELECT country_id, id, lat, lon FROM country_assets').all<{
			country_id: string;
			id: string;
			lat: number;
			lon: number;
		}>();
		for (const site of results) {
			expect(Math.abs(site.lat), `${site.country_id}/${site.id} lat`).toBeLessThanOrEqual(84);
			expect(Math.abs(site.lon), `${site.country_id}/${site.id} lon`).toBeLessThanOrEqual(180);
		}
	});

	it('serves the sites of a country with names, kinds and points', async () => {
		const player = await join('Mapper', 'iran');
		const response = await api('/api/countries/iran/sites', { token: player.token });

		expect(response.status).toBe(200);
		expect(response.body.country.nameFa).toBe('ایران');
		expect(response.body.summary.centers).toBeGreaterThanOrEqual(20);
		expect(response.body.summary.barracks).toBe(10);

		const capital = response.body.sites[0];
		expect(capital.kind).toBe('capital');
		expect(capital.nameFa).toContain('تهران');

		const kinds = new Set(response.body.sites.map((site: { kind: string }) => site.kind));
		for (const kind of ['port', 'refinery', 'power-plant', 'airport', 'hospital', 'barracks']) {
			expect(kinds.has(kind), kind).toBe(true);
		}
	});

	it('lets a salvo name one site and breaks exactly that one', async () => {
		const attacker = await join('Sniper', 'iran');
		await buy(attacker.token, 'missile_2', 1);

		const sites = await api('/api/countries/japan/sites', { token: attacker.token });
		const hospital = sites.body.sites.find((site: { kind: string }) => site.kind === 'hospital');
		expect(hospital).toBeTruthy();

		const launch = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_2', quantity: 1 }], targets: [{ assetId: hospital.id }] },
		});
		expect(launch.status).toBe(201);

		const landed = await landStrikes(attacker.token);
		const report = landed.body.landed[0];
		expect(report.targets).toHaveLength(1);
		expect(report.targets[0].assetId).toBe(hospital.id);
		expect(report.targets[0].healthAfter).toBeLessThan(report.targets[0].healthBefore);

		const after = await api('/api/countries/japan/sites', { token: attacker.token });
		const broken = after.body.sites.find((site: { id: string }) => site.id === hospital.id);
		expect(broken.health).toBeLessThan(100);
	});

	it('rejects a target that does not stand in that country', async () => {
		const attacker = await join('Sniper', 'iran');
		await buy(attacker.token, 'missile_1', 1);

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }], targets: [{ assetId: 'nowhere-1' }] },
		});
		expect(response.status).toBe(400);
	});
});
