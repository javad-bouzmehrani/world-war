import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { APP_JS_GLOBE } from '../src/ui/app-js-globe';
import { useFreshDatabase } from './helpers';

useFreshDatabase();

interface GlobePayload {
	countries: Record<string, number[][]>;
}

async function globe(): Promise<GlobePayload> {
	const response = await SELF.fetch('https://world-war.test/api/globe');
	expect(response.status).toBe(200);
	expect(response.headers.get('Content-Type')).toContain('application/json');
	expect(response.headers.get('Cache-Control')).toContain('max-age');
	return (await response.json()) as GlobePayload;
}

interface GlobeHarness {
	setData: (data: Record<string, number[][]>) => void;
	setView: (width: number, height: number, yaw: number, pitch: number) => void;
	project: (lon: number, lat: number) => [number, number, number];
	hit: (x: number, y: number) => string | null;
	near: (x: number, y: number) => string | null;
	centroid: (id: string) => [number, number];
}

function harness(data: Record<string, number[][]>): GlobeHarness {
	const factory = new Function(
		'state',
		'api',
		'fmt',
		'esc',
		'toast',
		'openAttack',
		APP_JS_GLOBE +
			`
		return {
			setData: function (value) { GLOBE_DATA = value; },
			setView: function (width, height, yaw, pitch) {
				globe.width = width; globe.height = height; globe.yaw = yaw; globe.pitch = pitch;
			},
			project: function (lon, lat) {
				var radius = Math.min(globe.width, globe.height) * 0.45;
				return globeProject(lon, lat, radius, globe.width / 2, globe.height / 2);
			},
			hit: function (x, y) { return globeHitTest(x, y); },
			near: function (x, y) { return globeNearbyHit(x, y); },
			centroid: function (id) { return globeCentroids()[id]; }
		};`,
	);

	const result = factory(
		{ countries: [], me: { id: 'p1' } },
		() => Promise.reject(new Error('no network in this test')),
		new Intl.NumberFormat('fa-IR'),
		(value: string) => value,
		() => undefined,
		() => undefined,
	) as GlobeHarness;

	result.setData(data);
	result.setView(400, 400, 0, 0);
	return result;
}

describe('globe data', () => {
	it('carries an outline for every country in the game', async () => {
		const { countries } = await globe();
		const rows = await env.DB.prepare('SELECT id FROM countries ORDER BY id').all<{ id: string }>();
		const seeded = (rows.results || []).map((row) => row.id).sort();

		expect(seeded.length).toBeGreaterThan(0);
		expect(Object.keys(countries).sort()).toEqual(seeded);
	});

	it('stores rings as lon/lat pairs inside the valid range', async () => {
		const { countries } = await globe();
		for (const [id, rings] of Object.entries(countries)) {
			expect(rings.length, `${id} has no ring`).toBeGreaterThan(0);
			for (const flat of rings) {
				expect(flat.length % 2, `${id} has an odd coordinate count`).toBe(0);
				expect(flat.length / 2, `${id} ring is too small`).toBeGreaterThanOrEqual(3);
				for (let i = 0; i < flat.length; i += 2) {
					expect(flat[i]).toBeGreaterThanOrEqual(-180);
					expect(flat[i]).toBeLessThanOrEqual(180);
					expect(flat[i + 1]).toBeGreaterThanOrEqual(-90);
					expect(flat[i + 1]).toBeLessThanOrEqual(90);
				}
			}
		}
	});

	it('puts the globe in the map tab of the game page', async () => {
		const response = await SELF.fetch('https://world-war.test/');
		const html = await response.text();

		expect(html).toContain('globe-canvas');
		expect(html).toContain("api('/globe')");
		expect(html).toContain('globe__legend');
	});
});

describe('globe geometry', () => {
	const rad = (value: number) => (value * Math.PI) / 180;

	it('turns a tap on a country into that country', async () => {
		const { countries } = await globe();
		const globeView = harness(countries);

		// The globe spins to the country, so its centre faces the viewer.
		globeView.setView(400, 400, -rad(53.5), 0);
		const iran = globeView.project(rad(53.5), rad(32.4));
		expect(iran[2]).toBeGreaterThan(0);
		expect(globeView.hit(iran[0], iran[1])).toBe('iran');

		globeView.setView(400, 400, -rad(138), 0);
		const japan = globeView.project(rad(138), rad(36));
		expect(japan[2]).toBeGreaterThan(0);
		expect(globeView.hit(japan[0], japan[1])).toBe('japan');
	});

	it('finds nothing on the ocean, outside the disc, or on the far side', async () => {
		const { countries } = await globe();
		const globeView = harness(countries);

		const ocean = globeView.project(0, 0.2);
		expect(ocean[2]).toBeGreaterThan(0);
		expect(globeView.hit(ocean[0], ocean[1])).toBeNull();

		expect(globeView.hit(-50, -50)).toBeNull();

		const farSide = globeView.project(rad(138), rad(36));
		expect(farSide[2]).toBeLessThan(0);
		expect(globeView.hit(farSide[0], farSide[1])).not.toBe('japan');
	});

	it('picks the country facing the player for every one of the 40 countries', async () => {
		const { countries } = await globe();
		const globeView = harness(countries);
		const missed: string[] = [];

		for (const id of Object.keys(countries)) {
			const anchor = globeView.centroid(id);
			const pitch = Math.max(-1, Math.min(1, anchor[1]));
			globeView.setView(390, 380, -anchor[0], pitch);
			if (globeView.hit(195, 190) !== id) missed.push(id);
		}

		expect(missed).toEqual([]);
	});

	it('falls back to the nearest country when a tap lands just off the shape', async () => {
		const { countries } = await globe();
		const globeView = harness(countries);
		const checks: string[] = [];

		for (const id of ['qatar', 'singapore', 'israel', 'japan']) {
			const anchor = globeView.centroid(id);
			const pitch = Math.max(-1, Math.min(1, anchor[1]));
			globeView.setView(390, 380, -anchor[0], pitch);
			const centre = globeView.project(anchor[0], anchor[1]);

			for (let step = 1; step <= 24; step++) {
				const x = centre[0] + step;
				if (globeView.hit(x, centre[1]) !== null) continue;
				checks.push(`${id}:${step}:${globeView.near(x, centre[1])}`);
				break;
			}
		}

		expect(checks.length).toBeGreaterThan(1);
		for (const check of checks) {
			const [id, , picked] = check.split(':');
			expect(picked, check).toBe(id);
		}
	});
});
