import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { GLOBE_COUNTRIES } from '../src/ui/globe-data';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

type Site = { country_id: string; id: string; province_id: string; kind: string; lat: number; lon: number };

function inRing(ring: number[], lon: number, lat: number): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
		const xi = ring[i];
		const yi = ring[i + 1];
		const xj = ring[j];
		const yj = ring[j + 1];
		if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

const insideCountry = (id: string, lon: number, lat: number): boolean =>
	(GLOBE_COUNTRIES[id] as number[][]).some((ring) => inRing(ring, lon, lat));

function kmToBorder(countryId: string, lon: number, lat: number): number {
	const kx = Math.cos((lat * Math.PI) / 180) * 111.32;
	const ky = 110.57;
	let best = Infinity;
	for (const ring of GLOBE_COUNTRIES[countryId] as number[][]) {
		for (let i = 0; i < ring.length; i += 2) {
			const j = (i + 2) % ring.length;
			const px = (lon - ring[i]) * kx;
			const py = (lat - ring[i + 1]) * ky;
			const dx = (ring[j] - ring[i]) * kx;
			const dy = (ring[j + 1] - ring[i + 1]) * ky;
			const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
			best = Math.min(best, Math.hypot(px - t * dx, py - t * dy));
		}
	}
	return best;
}

const km = (aLon: number, aLat: number, bLon: number, bLat: number): number =>
	Math.hypot(
		(bLon - aLon) * Math.cos((aLat * Math.PI) / 180) * 111.32,
		(bLat - aLat) * 110.57,
	);

describe('strategic sites', () => {
	it('gives every country at least 20 centres and 15 barracks, all placed on the map', async () => {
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
			expect(row.barracks, `${row.country_id} barracks`).toBeGreaterThanOrEqual(15);
			expect(row.unplaced, `${row.country_id} unplaced`).toBe(0);
		}
	});

	it('keeps every point inside the country that owns it', async () => {
		const { results } = await env.DB.prepare('SELECT country_id, id, lat, lon FROM country_assets').all<Site>();
		const outside = results.filter((site) => !insideCountry(site.country_id, site.lon, site.lat));
		expect(outside.map((site) => `${site.country_id}/${site.id} ${site.lon},${site.lat}`)).toEqual([]);
	});

	it('leaves no province without an important site', async () => {
		const { results } = await env.DB.prepare(
			`SELECT p.country_id, p.id FROM country_provinces p
			 WHERE NOT EXISTS (
				SELECT 1 FROM country_assets a
				WHERE a.country_id = p.country_id AND a.province_id = p.id AND a.kind <> 'barracks'
			 )`,
		).all<{ country_id: string; id: string }>();
		expect(results.map((row) => `${row.country_id}/${row.id}`)).toEqual([]);
	});

	it('does not stack two sites of a country on one spot', async () => {
		const { results } = await env.DB.prepare(
			'SELECT country_id, id, kind, lat, lon FROM country_assets ORDER BY country_id, lat, lon',
		).all<Site>();
		const crowded: string[] = [];
		for (let i = 0; i < results.length; i += 1) {
			for (let j = i + 1; j < results.length; j += 1) {
				if (results[j].country_id !== results[i].country_id) break;
				if (km(results[i].lon, results[i].lat, results[j].lon, results[j].lat) < 0.5) {
					crowded.push(`${results[i].country_id}: ${results[i].id} / ${results[j].id}`);
				}
			}
		}
		expect(crowded).toEqual([]);
	});

	it('puts real ports on the coast, at most four per country', async () => {
		const { results } = await env.DB.prepare(
			"SELECT country_id, id, name_fa, lat, lon FROM country_assets WHERE kind = 'port' ORDER BY country_id",
		).all<{ country_id: string; id: string; name_fa: string; lat: number; lon: number }>();

		const perCountry = new Map<string, number>();
		for (const port of results) {
			perCountry.set(port.country_id, (perCountry.get(port.country_id) ?? 0) + 1);
			expect(kmToBorder(port.country_id, port.lon, port.lat), `${port.id} coast`).toBeLessThan(100);
			expect(port.name_fa.startsWith('بندر '), port.id).toBe(true);
		}
		for (const [countryId, count] of perCountry) {
			expect(count, `${countryId} ports`).toBeLessThanOrEqual(4);
			expect(count, `${countryId} ports`).toBeGreaterThanOrEqual(2);
		}
		// Landlocked: no sea port at all.
		expect(perCountry.get('afghanistan')).toBeUndefined();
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
		expect(response.body.summary.barracks).toBeGreaterThanOrEqual(15);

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
