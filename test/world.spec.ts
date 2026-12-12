import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, useFreshDatabase } from './helpers';
import { PROVINCE_TOTAL } from '../src/ui/province-groups';
import { MAP_COUNTRIES } from '../src/ui/map-countries';
import { PLAYABLE_COUNTRY_IDS } from '../src/ui/playable-countries';

useFreshDatabase();

const PASSWORD = 'world-war-1';

async function signUp(name: string, email: string): Promise<{ token: string; playerId: string; countryId: string }> {
	const response = await api('/api/auth/signup', {
		method: 'POST',
		body: { name, email, password: PASSWORD },
	});
	expect(response.status).toBe(201);
	return {
		token: response.body.token as string,
		playerId: (response.body.player as { id: string }).id,
		countryId: (response.body.player as { countryId: string }).countryId,
	};
}

describe('the globe game', () => {
	it('serves the map the page draws: one country per row, all of them free', async () => {
		// A leftover room row lives in the same table and must not show up as a seat.
		await env.DB.prepare(
			"INSERT INTO countries (id, name, name_fa, flag, owner_id, integrity, max_integrity, integrity_at, selectable) VALUES ('r1.iran', 'Room Iran', 'روم', '🏳', NULL, 1, 1, 0, 1)"
		).run();
		const world = await api('/api/world');
		expect(world.status).toBe(200);
		const countries = world.body.countries as { id: string; ownerId: string | null }[];
		expect(countries.length).toBe(PLAYABLE_COUNTRY_IDS.length);
		expect(countries.every((country) => country.ownerId === null)).toBe(true);
		const ids = countries.map((country) => country.id);
		expect(ids).toContain('iran');
		expect(ids).toContain('palestine');
		expect(ids).not.toContain('israel');
		expect(ids).not.toContain('uae');
		expect(world.body.me).toBeNull();
	});

	it('keeps money, industry, taxes and missiles out of the API', async () => {
		const country = await api('/api/countries/iran');
		expect(country.status).toBe(200);
		expect(country.body.nameFa).toBeTruthy();
		expect(country.body.money).toBeUndefined();
		expect(country.body.integrity).toBeUndefined();
		expect(country.body.profile.population).toBeGreaterThan(0);
	});

	it('signs a commander up with an email and gives them one country', async () => {
		const player = await signUp('کوروش', 'koorosh@test.local');
		expect(player.countryId).toBeTruthy();

		const mine = await api('/api/me', { token: player.token });
		expect(mine.status).toBe(200);
		const countries = mine.body.countries as { id: string }[];
		expect(countries).toHaveLength(1);
		expect(countries[0].id).toBe(player.countryId);

		const owner = await env.DB.prepare('SELECT owner_id FROM countries WHERE id = ?')
			.bind(player.countryId)
			.first<{ owner_id: string }>();
		expect(owner?.owner_id).toBe(player.playerId);
	});

	it('hands a free country to the commander who claims it and nobody else', async () => {
		const first = await signUp('داریوش', 'daryoush@test.local');
		const claim = await api('/api/world/claim', { method: 'POST', token: first.token, body: { countryId: 'turkey' } });
		expect(claim.status).toBe(200);
		const countries = claim.body.countries as { id: string; ownerId: string | null }[];
		expect(countries.find((country) => country.id === 'turkey')?.ownerId).toBe(first.playerId);

		const second = await signUp('خشایار', 'khashayar@test.local');
		const stolen = await api('/api/world/claim', { method: 'POST', token: second.token, body: { countryId: 'turkey' } });
		expect(stolen.status).toBe(409);
	});

	it('refuses a claim without a session or without a country', async () => {
		const anonymous = await api('/api/world/claim', { method: 'POST', body: { countryId: 'greece' } });
		expect(anonymous.status).toBe(401);

		const player = await signUp('آریوبرزن', 'ariobarzan@test.local');
		const empty = await api('/api/world/claim', { method: 'POST', token: player.token, body: {} });
		expect(empty.status).toBe(400);
	});

	it('ships the shapes the canvas needs for every country and its provinces', async () => {
		const globe = await api('/api/globe');
		expect(globe.status).toBe(200);
		const countries = globe.body.countries as Record<string, number[][]>;
		expect(Object.keys(countries).length).toBe(Object.keys(MAP_COUNTRIES).length);
		expect(Object.keys(countries)).toContain('palestine');
		expect(Object.keys(countries)).not.toContain('israel');
		for (const rings of Object.values(countries)) {
			expect(rings.length).toBeGreaterThan(0);
			expect(rings[0].length).toBeGreaterThan(2);
		}
		const provinces = globe.body.provinces as Record<string, { name: string; rings: string[] }[]>;
		const total = Object.values(provinces).reduce((sum, list) => sum + list.length, 0);
		expect(total).toBe(PROVINCE_TOTAL);
		for (const list of Object.values(provinces)) {
			expect(list.length).toBeGreaterThanOrEqual(1);
			expect(list.length).toBeLessThanOrEqual(4);
		}
		expect(provinces.iran.length).toBe(2);
	});
});
