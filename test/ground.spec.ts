import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:test';
import { countryGeo } from '../src/services/country-geo';
import { api, buy, join, useFreshDatabase } from './helpers';

const ROOM_SAMPLE_CODE = '48213';

async function firstProvince(countryId: string): Promise<string> {
	const response = await api(`/api/countries/${countryId}/provinces`);
	expect(response.status).toBe(200);
	return response.body.provinces[0].id;
}

describe('ground offensives', () => {
	useFreshDatabase();

	it('lifts a helicopter force, charges for it and puts it on the road', async () => {
		const player = await join('Ali', 'iran');
		const before = (await api('/api/me', { token: player.token })).body.money;
		const province = await firstProvince('iraq');

		const launch = await api('/api/ground/launch', {
			method: 'POST',
			token: player.token,
			body: { countryId: 'iraq', provinceId: province, mode: 'helicopter', troops: 1_000, tanks: 0 },
		});

		expect(launch.status).toBe(201);
		expect(launch.body.cost).toBe(4_000_000);
		expect(launch.body.arriveAt).toBeGreaterThan(launch.body.departAt);
		expect(launch.body.progress).toBe(0);

		const after = (await api('/api/me', { token: player.token })).body.money;
		// Income can tick between the two reads; the lift itself costs exactly 4M.
		expect(before - after).toBeGreaterThanOrEqual(3_999_000);

		const desk = await api('/api/ground', { token: player.token });
		expect(desk.body.units).toHaveLength(1);
		expect(desk.body.units[0].mode).toBe('helicopter');
		expect(desk.body.modes).toHaveLength(3);
	});

	it('refuses an armoured column against a country it has no border with', async () => {
		const player = await join('Ali', 'iran');
		const province = await firstProvince('japan');

		const launch = await api('/api/ground/launch', {
			method: 'POST',
			token: player.token,
			body: { countryId: 'japan', provinceId: province, mode: 'apc', troops: 1_000, tanks: 0 },
		});

		expect(launch.status).toBe(400);
		expect(launch.body.error.message).toContain('مرز');
	});

	it('rolls an armoured column over a shared border', async () => {
		const player = await join('Ali', 'iran');
		const province = await firstProvince('iraq');

		const launch = await api('/api/ground/launch', {
			method: 'POST',
			token: player.token,
			body: { countryId: 'iraq', provinceId: province, mode: 'apc', troops: 2_000, tanks: 0 },
		});

		expect(launch.status).toBe(201);
		expect(launch.body.cost).toBe(3_000_000);
	});

	it('fights with the army once it lands', async () => {
		const player = await join('Ali', 'iran');
		const province = await firstProvince('iraq');

		const launch = await api('/api/ground/launch', {
			method: 'POST',
			token: player.token,
			body: { countryId: 'iraq', provinceId: province, mode: 'apc', troops: 6_000, tanks: 0 },
		});
		expect(launch.status).toBe(201);

		// The trip is over: move the clock past the landing.
		await env.DB.prepare('UPDATE ground_units SET arrive_at = 0 WHERE id = ?').bind(launch.body.id).run();
		const desk = await api('/api/ground', { token: player.token });

		expect(desk.body.units).toHaveLength(0);
		const row = await env.DB.prepare('SELECT resolved_at, won FROM ground_units WHERE id = ?')
			.bind(launch.body.id)
			.first<{ resolved_at: number | null; won: number | null }>();
		expect(row?.resolved_at).not.toBeNull();
		expect(row?.won).not.toBeNull();
	});

	it('reveals other armies only to the owner of a reconnaissance satellite', async () => {
		const attacker = await join('Ali', 'iran');
		const watcher = await join('Sara', 'turkey');
		const province = await firstProvince('japan');

		const launch = await api('/api/ground/launch', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', provinceId: province, mode: 'carrier', troops: 500, tanks: 0 },
		});
		expect(launch.status).toBe(201);

		const blind = await api('/api/ground', { token: watcher.token });
		expect(blind.body.contacts).toHaveLength(0);

		const bought = await api('/api/logistics/satellite', {
			method: 'POST',
			token: watcher.token,
			body: { kind: 'recon' },
		});
		expect(bought.status).toBe(201);

		const watching = await api('/api/ground', { token: watcher.token });
		expect(watching.body.contacts).toHaveLength(1);
		// A red contact on the map never says where it is going.
		expect(watching.body.contacts[0].countryId).toBe('');
		expect(watching.body.contacts[0].route).toBeNull();
		expect(watching.body.contacts[0].progress).toBeGreaterThanOrEqual(0);
	});
});

describe('country coordinates in a room world', () => {
	useFreshDatabase();

	it('finds a room country through its base id', async () => {
		// A room keys its copy of the map as `<code>.iraq`; the coordinate sheet
		// only knows `iraq`, and an army route must not go missing over that.
		const geo = await countryGeo(env.DB, `${ROOM_SAMPLE_CODE}.iraq`);
		expect(geo?.lat).toBeCloseTo(33.3, 1);
		expect(geo?.lon).toBeCloseTo(44.4, 1);
	});

	it('falls back to the outline for a country the sheet never listed', async () => {
		const geo = await countryGeo(env.DB, `${ROOM_SAMPLE_CODE}.japan`);
		expect(geo).not.toBeNull();
		expect(geo!.lat).toBeGreaterThan(30);
		expect(geo!.lat).toBeLessThan(46);
		expect(geo!.lon).toBeGreaterThan(129);
		expect(geo!.lon).toBeLessThan(146);
	});
});
