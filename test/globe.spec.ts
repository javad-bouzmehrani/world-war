import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { APP_JS_GLOBE } from '../src/ui/app-js-globe';
import { decodeRing } from '../src/ui/ring-codec';
import { useFreshDatabase } from './helpers';

useFreshDatabase();

interface GlobePayload {
	countries: Record<string, number[][]>;
	provinces: Record<string, { name: string; rings: number[][] }[]>;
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
	zoomAt: (next: number, x: number, y: number) => void;
	zoomOf: () => number;
	pointOf: (lon: number, lat: number) => [number, number, number];
	provinceShapes: (source: Record<string, { name: string; rings: number[][] }[]>) => { rings: Float64Array[] }[];
	provinceAt: (lon: number, lat: number, shapes: { rings: Float64Array[] }[]) => boolean;
	drawProvinces: (ctx: Record<string, unknown>) => void;
	setZoom: (zoom: number) => void;
	clampedPan: (
		width: number,
		height: number,
		zoom: number,
		panX: number,
		panY: number
	) => { panX: number; panY: number; radius: number };
	shadeStops: (zoom: number) => { at: number; color: string }[];
	setFilters: (next: Record<string, boolean>) => void;
	relocate: (id: string, lon: number, lat: number, port: boolean) => [number, number];
	spread: (id: string, lon: number, lat: number, count: number, gapPx: number, radiusPx: number) => [number, number][];
	inside: (id: string, lon: number, lat: number) => boolean;
	borderKm: (id: string, lon: number, lat: number) => number;
	focusSites: (sites: Record<string, unknown>[]) => void;
	placed: () => { lon: number; lat: number; site: { id: string; nameFa: string } }[];
	siteAt: (x: number, y: number) => { id: string; nameFa: string } | null;
	setCountries: (list: { id: string; nameFa?: string; ownerId?: string | null }[]) => void;
	setGameProvinces: (map: Record<string, unknown[]>) => void;
	spots: () => Record<string, { province: { id: string }; at: [number, number] }[]> | null;
	assignProvince: (id: string) => string | null;
	color: (id: string) => string;
	ringOf: (id: string) => number[][] | null;
	centroidOf: (id: string) => [number, number] | null;
	wheelActions: (country: { id: string; ownerId?: string | null }, me: { id: string }) => string[];
	wheelAngle: (index: number, count: number) => number;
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
		function stubCtx() {
			return new Proxy({}, {
				get: function (target, key) { return target[key] || function () {}; },
				set: function (target, key, value) { target[key] = value; return true; }
			});
		}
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
			centroid: function (id) { return globeCentroids()[id]; },
			zoomAt: function (next, x, y) { globeZoomAt(next, x, y); },
			zoomOf: function () { return globe.zoom; },
			pointOf: function (lon, lat) {
				var v = globeView();
				return globeProject(lon, lat, v.radius, v.cx, v.cy);
			},
			provinceShapes: function (source) { layer.provinceSource = source; layer.shapes = null; return globeProvinceShapes(); },
			provinceAt: function (lon, lat, shapes) {
				var rings = shapes.map(function (s) { return [s.rings[0]]; });
				return rings.some(function (set) { return globeInsideRings(set, lon, lat); });
			},
			drawProvinces: function (ctx) {
				var v = globeView();
				globeDrawProvinces(ctx, v.cx, v.cy, v.radius);
			},
			setZoom: function (z) { globe.zoom = z; },
			clampedPan: function (width, height, zoom, panX, panY) {
				globe.width = width;
				globe.height = height;
				globe.zoom = zoom;
				globe.panX = panX;
				globe.panY = panY;
				globeClampView();
				return { panX: globe.panX, panY: globe.panY, radius: globeView().radius };
			},
			shadeStops: function (z) {
				globe.zoom = z;
				var sets = [];
				var ctx = {
					createRadialGradient: function () {
						var stops = [];
						sets.push(stops);
						return { addColorStop: function (at, color) { stops.push({ at: at, color: color }); } };
					},
					beginPath: function () {},
					arc: function () {},
					closePath: function () {},
					fill: function () {},
					stroke: function () {},
					save: function () {},
					restore: function () {},
					fillStyle: ''
				};
				globeDrawShade(ctx, 100, 100, 300);
				return sets[0];
			},
			setFilters: function (next) {
				Object.keys(next).forEach(function (key) { layer.filters[key] = next[key]; });
			},
			relocate: function (id, lonDeg, latDeg, port) {
				var polys = globeRings()[id];
				var out = globeRelocateMarker(polys, (lonDeg * Math.PI) / 180, (latDeg * Math.PI) / 180, port);
				return [(out[0] * 180) / Math.PI, (out[1] * 180) / Math.PI];
			},
			inside: function (id, lonDeg, latDeg) {
				return globeInsideRings(globeRings()[id], (lonDeg * Math.PI) / 180, (latDeg * Math.PI) / 180);
			},
			spread: function (id, lonDeg, latDeg, count, gapPx, radiusPx) {
				var polys = globeRings()[id];
				var gap = gapPx / radiusPx;
				var taken = [];
				var out = [];
				for (var i = 0; i < count; i++) {
					var point = globeSpreadMarker(polys, taken, (lonDeg * Math.PI) / 180, (latDeg * Math.PI) / 180, gap);
					taken.push(point);
					out.push([(point[0] * 180) / Math.PI, (point[1] * 180) / Math.PI]);
				}
				return out;
			},
			borderKm: function (id, lonDeg, latDeg) {
				var border = globeNearestBorder(globeRings()[id], (lonDeg * Math.PI) / 180, (latDeg * Math.PI) / 180);
				var dLat = border[1] - (latDeg * Math.PI) / 180;
				var dLon = border[0] - (lonDeg * Math.PI) / 180;
				return Math.sqrt(dLat * dLat + dLon * dLon) * 6371;
			},
			focusSites: function (list) {
				state.globeFocus = { countryId: 'iran', nameFa: 'ایران', sites: list, silos: [], loading: false };
				globe.sitesCache = null;
				var v = globeView();
				globeDrawSites(stubCtx(), v.cx, v.cy, v.radius);
			},
			placed: function () { return globe.sitesPlaced || []; },
			siteAt: function (x, y) { return globeNearbySite(x, y); },
			setCountries: function (list) { state.countries = list; },
			setGameProvinces: function (map) { layer.data = { provinces: map }; layer.spots = null; },
			spots: function () { return globeProvinceSpots(); },
			assignProvince: function (id) {
				var ring = globeRingOf(id) || [];
				var flat = [];
				var first = ring[0] || [];
				for (var i = 0; i < first.length; i++) flat.push((first[i] * Math.PI) / 180);
				var at = globeCentroidOf(id) || [0, 0];
				var shape = { country: globeBaseId(id), rings: [new Float64Array(flat)], lon: at[0], lat: at[1], province: null };
				layer.loadedAt += 1;
				globeAssignProvinces([shape], globeProvinceSpots());
				return shape.province ? shape.province.id : null;
			},
			color: function (id) { return globeColorOf(globeCountryById(id)); },
			ringOf: function (id) { return globeRingOf(id); },
			centroidOf: function (id) { return globeCentroidOf(id); },
			wheelActions: function (country, me) {
				return globeWheelActions(country, me).map(function (verb) { return verb.id; });
			},
			wheelAngle: function (index, count) { return globeWheelAngle(index, count); }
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

	it('ships real province boundaries for every country in the game', async () => {
		const data = await globe();
		const provinces = data.provinces;

		expect(Object.keys(provinces).sort()).toEqual(Object.keys(data.countries).sort());
		expect(provinces.iran.length).toBe(31);
		expect(provinces.russia.length).toBeGreaterThan(50);

		for (const [id, shapes] of Object.entries(provinces)) {
			expect(shapes.length, `${id} has no province`).toBeGreaterThan(0);
			for (const shape of shapes) {
				expect(shape.name.length).toBeGreaterThan(0);
				expect(shape.rings.length).toBeGreaterThan(0);
				for (const wire of shape.rings) {
					// Rings travel delta+varint encoded; decode before checking the degrees.
					const flat = decodeRing(wire);
					expect(flat.length % 2, `${id}/${shape.name} has an odd coordinate count`).toBe(0);
					expect(flat.length / 2, `${id}/${shape.name} ring is too small`).toBeGreaterThanOrEqual(3);
					for (let i = 0; i < flat.length; i += 2) {
						expect(flat[i]).toBeGreaterThanOrEqual(-180);
						expect(flat[i]).toBeLessThanOrEqual(180);
						expect(flat[i + 1]).toBeGreaterThanOrEqual(-90);
						expect(flat[i + 1]).toBeLessThanOrEqual(90);
					}
				}
			}
		}
	});

	it('keeps the province layer light enough for a phone', async () => {
		const response = await SELF.fetch('https://world-war.test/api/globe');
		const body = await response.text();
		expect(body.length).toBeLessThan(700_000);
	});

	it('puts the globe in the map tab of the game page', async () => {
		const response = await SELF.fetch('https://world-war.test/');
		const html = await response.text();

		expect(html).toContain('globe-canvas');
		expect(html).toContain("api('/globe')");
		expect(html).toContain('globe__legend');
	});
});

describe('globe room worlds', () => {
	it('colours and finds a room country, whose id carries the room code', async () => {
		const { countries } = await globe();
		const view = harness(countries);
		view.setCountries([
			{ id: '19633.iran', nameFa: 'ایران', ownerId: 'p2' },
			{ id: '19633.russia', nameFa: 'روسیه', ownerId: null }
		]);

		// The outlines are keyed by the base country, so a room id must still reach them.
		expect(view.color('19633.iran')).toBe(view.color('iran'));
		expect(view.color('19633.iran')).not.toBe('#3f4650');
		expect(view.color('19633.russia')).toBe('#3f4650');
		expect(view.ringOf('19633.iran')).toEqual(view.ringOf('iran'));
		expect(view.centroidOf('19633.iran')).toEqual(view.centroidOf('iran'));
	});

	it('keeps the plain ids working after a room list replaces it', async () => {
		const { countries } = await globe();
		const view = harness(countries);
		view.setCountries([{ id: '19633.iran', nameFa: 'ایران', ownerId: 'p2' }]);
		view.setCountries([{ id: 'iran', nameFa: 'ایران', ownerId: 'p3' }]);

		expect(view.color('iran')).not.toBe('#3f4650');
		expect(view.ringOf('19633.iran')).toEqual(view.ringOf('iran'));
	});

	it('finds the provinces of a room country, whose id carries the room code', async () => {
		const { countries } = await globe();
		const view = harness(countries);
		view.setCountries([{ id: '19633.iran', nameFa: 'ایران', ownerId: 'p2' }]);
		view.setGameProvinces({ '19633.iran': [{ id: 'tehran' }, { id: 'shiraz' }] });

		const spots = view.spots();
		expect(Object.keys(spots || {})).toEqual(['19633.iran']);
		expect(spots?.['19633.iran']).toHaveLength(2);
		// The real province shapes are keyed by the base country, so the sheet still
		// has to take them for a room's own copy of that country.
		expect(view.assignProvince('19633.iran')).toMatch(/tehran|shiraz/);
	});
});

describe('globe geometry', () => {
	const rad = (value: number) => (value * Math.PI) / 180;

	it('pulls a site seeded outside the border back inside the country', async () => {
		const { countries } = await globe();
		const view = harness(countries);

		// Paris, an obviously foreign point, must land inside Iran's outline.
		const [lon, lat] = view.relocate('iran', 2.35, 48.85, false);
		expect(view.inside('iran', lon, lat)).toBe(true);
		expect(view.borderKm('iran', lon, lat)).toBeLessThan(120);
	});

	it('spreads markers that share one coordinate so none sits on another', async () => {
		const { countries } = await globe();
		const view = harness(countries);

		const points = view.spread('iran', 51.4, 35.7, 10, 15, 240);
		for (const [lon, lat] of points) expect(view.inside('iran', lon, lat)).toBe(true);
		for (let a = 0; a < points.length; a += 1) {
			for (let b = a + 1; b < points.length; b += 1) {
				const dLon = rad(points[a][0] - points[b][0]);
				const dLat = rad(points[a][1] - points[b][1]);
				expect(
					Math.sqrt(dLon * dLon + dLat * dLat) * 240,
					`points ${a}=${JSON.stringify(points[a])} and ${b}=${JSON.stringify(points[b])}`
				).toBeGreaterThanOrEqual(14.5);
			}
		}
	});

	it('sets a port on the coast, still inside the country', async () => {
		const { countries } = await globe();
		const view = harness(countries);

		// Tehran is inland: a port there must slide out to the shoreline.
		const [lon, lat] = view.relocate('iran', 51.4, 35.7, true);
		expect(view.inside('iran', lon, lat)).toBe(true);
		expect(view.borderKm('iran', lon, lat)).toBeLessThan(40);
	});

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

	it('keeps the ground point under the fingers while zooming in', async () => {
		const { countries } = await globe();
		const globeView = harness(countries);
		globeView.setView(400, 400, -rad(53.5), 0);

		const before = globeView.pointOf(rad(53.5), rad(32.4));
		expect(before[2]).toBeGreaterThan(0);
		globeView.zoomAt(2.5, before[0], before[1]);

		expect(globeView.zoomOf()).toBeCloseTo(2.5, 6);
		const after = globeView.pointOf(rad(53.5), rad(32.4));
		expect(Math.abs(after[0] - before[0])).toBeLessThan(0.6);
		expect(Math.abs(after[1] - before[1])).toBeLessThan(0.6);

		globeView.zoomAt(50, 200, 200);
		expect(globeView.zoomOf()).toBe(20);
	});

	it('builds the province rings at the size of the payload', async () => {
		const { countries, provinces } = await globe();
		const globeView = harness(countries);
		const shapes = globeView.provinceShapes(provinces);
		expect(shapes.length).toBe(1461);
		for (const shape of shapes) {
			expect(shape.rings.length).toBeGreaterThan(0);
			for (const ring of shape.rings) {
				expect(ring.length % 2).toBe(0);
				expect(ring.length / 2).toBeGreaterThanOrEqual(3);
				for (let i = 0; i < ring.length; i += 2) {
					expect(Math.abs(ring[i])).toBeLessThanOrEqual(Math.PI + 0.01);
					expect(Math.abs(ring[i + 1])).toBeLessThanOrEqual(Math.PI / 2 + 0.01);
				}
			}
		}
	});

	it('draws province outlines on the canvas once the globe is zoomed in', async () => {
		const { countries, provinces } = await globe();
		const viewer = harness(countries);
		viewer.setView(900, 600, -rad(53.5), 0);
		viewer.provinceShapes(provinces);
		viewer.setZoom(2);

		const calls = { paths: 0, strokes: 0, fills: 0, points: 0 };
		const ctx = {
			save() {},
			restore() {},
			beginPath: () => void (calls.paths += 1),
			moveTo: () => void (calls.points += 1),
			lineTo: () => void (calls.points += 1),
			closePath() {},
			arc: () => void (calls.points += 1),
			stroke: () => void (calls.strokes += 1),
			fill: () => void (calls.fills += 1),
			set lineJoin(_value: string) {},
			set lineWidth(_value: number) {},
			set fillStyle(_value: string) {},
			set strokeStyle(_value: string) {},
		};
		viewer.drawProvinces(ctx as unknown as Record<string, unknown>);
		expect(calls.strokes).toBeGreaterThan(50);
		expect(calls.points).toBeGreaterThan(500);

		const quiet = { ...calls };
		viewer.setZoom(1);
		viewer.drawProvinces(ctx as unknown as Record<string, unknown>);
		expect(calls.strokes).toBe(quiet.strokes);

		viewer.setZoom(2);
		viewer.setFilters({ provinces: false });
		viewer.drawProvinces(ctx as unknown as Record<string, unknown>);
		expect(calls.strokes).toBe(quiet.strokes);
	});

	it('draws province outlines after a small pinch on a phone', async () => {
		const { countries, provinces } = await globe();
		const viewer = harness(countries);
		viewer.setView(390, 380, -rad(53.5), 0);
		viewer.provinceShapes(provinces);
		viewer.setZoom(1.2);

		const calls = { strokes: 0, points: 0 };
		const ctx = {
			save() {},
			restore() {},
			beginPath() {},
			moveTo: () => void (calls.points += 1),
			lineTo: () => void (calls.points += 1),
			closePath() {},
			arc: () => void (calls.points += 1),
			stroke: () => void (calls.strokes += 1),
			fill() {},
			set lineJoin(_value: string) {},
			set lineWidth(_value: number) {},
			set fillStyle(_value: string) {},
			set strokeStyle(_value: string) {},
			set globalAlpha(_value: number) {},
		};
		viewer.drawProvinces(ctx as unknown as Record<string, unknown>);
		expect(calls.strokes).toBeGreaterThan(20);
		expect(calls.points).toBeGreaterThan(200);
	});

	it('keeps the globe over the canvas however far a pinch drags it', async () => {
		const { countries } = await globe();
		const viewer = harness(countries);

		for (const zoom of [1.4, 2, 5, 20]) {
			const out = viewer.clampedPan(330, 380, zoom, 9000, -9000);
			const cx = 330 / 2 + out.panX;
			const cy = 380 / 2 + out.panY;
			expect(cx - out.radius).toBeLessThanOrEqual(330 * 0.08);
			expect(cx + out.radius).toBeGreaterThanOrEqual(330 * 0.92);
			expect(cy - out.radius).toBeLessThanOrEqual(380 * 0.08);
			expect(cy + out.radius).toBeGreaterThanOrEqual(380 * 0.92);
		}

		const flat = viewer.clampedPan(330, 380, 1, 9000, 9000);
		expect(Math.abs(flat.panX)).toBeLessThan(30);
		expect(Math.abs(flat.panY)).toBeLessThan(30);
	});

	it('keeps the globe readable when zoomed in instead of shading it black', async () => {
		const { countries } = await globe();
		const viewer = harness(countries);

		const rim = (zoom: number) => {
			const stops = viewer.shadeStops(zoom);
			const last = stops[stops.length - 1].color;
			return Number(last.slice(last.lastIndexOf(',') + 1, last.lastIndexOf(')')).trim());
		};

		expect(rim(1)).toBeGreaterThan(0.55);
		expect(rim(2)).toBeLessThan(0.5);
		expect(rim(4)).toBeLessThan(0.3);
		expect(rim(8)).toBeLessThan(0.2);
		for (let zoom = 1.5; zoom <= 12; zoom += 1.5) {
			expect(rim(zoom)).toBeLessThan(rim(zoom - 1.5));
		}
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

	it('opens the site that sits under a tap', async () => {
		const { countries } = await globe();
		const map = harness(countries);
		map.setView(900, 900, -rad(51.4), 0);

		const sites = [
			{ id: 'iran-tehran-capital', kind: 'capital', nameFa: 'کاخ حکومت تهران', provinceFa: 'تهران', health: 100, lat: 35.7, lon: 51.4 },
			{ id: 'iran-port-shahid-rajaee', kind: 'port', nameFa: 'بندر شهید رجایی', provinceFa: 'هرمزگان', health: 100, lat: 27.14, lon: 56.21 },
		];
		map.focusSites(sites);

		const placed = map.placed();
		expect(placed).toHaveLength(2);
		for (const entry of placed) {
			map.setView(900, 900, -entry.lon, 0);
			const point = map.pointOf(entry.lon, entry.lat);
			expect(point[2], entry.site.id).toBeGreaterThan(0.08);
			const hit = map.siteAt(point[0], point[1]);
			expect(hit?.id, entry.site.id).toBe(entry.site.id);
			expect(hit?.nameFa, entry.site.id).toBe(entry.site.nameFa);
		}
		expect(map.siteAt(4, 4)).toBeNull();
	});

	it('draws an in-flight missile as a rocket with its own fast poll', () => {
		expect(APP_JS_GLOBE).toContain("if (kind === 'missile')");
		expect(APP_JS_GLOBE).toContain("globeSprite(ctx, 'missile'");
		expect(APP_JS_GLOBE).toContain('GLOBE_MISSILE_REFRESH_MS = 4000');
	});

	it('lands the missile on its aim point and leaves a fireball, not a parked rocket', () => {
		expect(APP_JS_GLOBE).toContain('function globeBlast(');
		expect(APP_JS_GLOBE).toContain('GLOBE_BLAST_SECONDS = 3.2');
		expect(APP_JS_GLOBE).toContain('if (strike.resolved || nowSec >= strike.arriveAt)');
		expect(APP_JS_GLOBE).toContain('globeStrikeTarget(strike)');
		expect(APP_JS_GLOBE).toContain('typeof strike.toLat === ');
		// Markers are screen-size symbols: a deep zoom must not inflate them.
		expect(APP_JS_GLOBE).toContain('Math.min(2.2, 1.4 + radius / 1200)');
		expect(APP_JS_GLOBE).toContain('Math.max(7, Math.min(11, radius / 55))');
		expect(APP_JS_GLOBE).toContain('zoomMax: 20');
		// The flight clock is the server's, not this device's.
		expect(APP_JS_GLOBE).toContain('serverNow()');
		expect(APP_JS_GLOBE).toContain('state.clockOffset = war.now');
	});
});

describe('the country action wheel', () => {
	it('offers every verb on a rival country', () => {
		const map = harness({ iran: [[0, 0, 5, 0, 5, 5, 0, 5]] });
		expect(map.wheelActions({ id: 'iran', ownerId: 'p2' }, { id: 'p1' })).toEqual([
			'attack',
			'ground',
			'tribute',
			'treaty',
			'trade',
			'focus',
		]);
	});

	it('never points a strike or a pact at your own country', () => {
		const map = harness({ iran: [[0, 0, 5, 0, 5, 5, 0, 5]] });
		expect(map.wheelActions({ id: 'iran', ownerId: 'p1' }, { id: 'p1' })).toEqual(['trade', 'focus']);
	});

	it('leaves a country nobody holds with trade and focus only', () => {
		const map = harness({ iran: [[0, 0, 5, 0, 5, 5, 0, 5]] });
		expect(map.wheelActions({ id: 'iran', ownerId: null }, { id: 'p1' })).toEqual(['trade', 'focus']);
	});

	it('spreads the slots evenly clockwise from the top', () => {
		const map = harness({});
		expect([0, 1, 2, 3].map((i) => map.wheelAngle(i, 4))).toEqual([-90, 0, 90, 180]);
		expect(map.wheelAngle(0, 6)).toBe(-90);
		expect(map.wheelAngle(3, 6)).toBe(90);
		// One verb still lands on the top slot instead of dividing by zero.
		expect(map.wheelAngle(0, 0)).toBe(-90);
	});

	it('keeps the outlines on disk so a revisit paints before the network answers', () => {
		expect(APP_JS_GLOBE).toContain("GLOBE_CACHE_KEY = 'ww.globe.v1'");
		expect(APP_JS_GLOBE).toContain('globeCacheRead()');
		expect(APP_JS_GLOBE).toContain('globeCacheWrite(GLOBE_DATA, layer.provinceSource)');
	});
});
