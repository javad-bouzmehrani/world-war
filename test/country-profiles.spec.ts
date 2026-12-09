import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { TRAIT_POWER, TRAIT_POWER_TOLERANCE } from '../src/config';
import { COUNTRY_TRAITS, TRAITS, findTrait, traitPower } from '../src/country-traits';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

interface ProfileRow {
	country_id: string;
	area_km2: number;
	population: number;
	climate: string;
	regime: string;
	gdp_per_capita: number;
	region: string;
	traits: string;
}

async function profiles(): Promise<Map<string, ProfileRow>> {
	const { results } = await env.DB.prepare('SELECT * FROM country_profiles').all<ProfileRow>();
	return new Map(results.map((row) => [row.country_id, row]));
}

describe('country sheets', () => {
	it('fills a real-world sheet for every seeded country', async () => {
		const rows = await profiles();
		const { results: countries } = await env.DB.prepare('SELECT id FROM countries').all<{ id: string }>();

		expect(countries.length).toBe(40);
		expect(rows.size).toBe(40);
		expect(countries.filter((country) => !rows.has(country.id))).toEqual([]);

		for (const row of rows.values()) {
			expect(row.area_km2).toBeGreaterThan(0);
			expect(row.population).toBeGreaterThan(0);
			expect(row.gdp_per_capita).toBeGreaterThan(0);
			expect(['temperate', 'cold', 'desert', 'arid', 'mediterranean', 'tropical', 'subtropical', 'monsoon']).toContain(
				row.climate,
			);
		}
	});

	it('carries the true size and population of each country', async () => {
		const rows = await profiles();

		expect(rows.get('iran')?.population).toBe(91_567_738);
		expect(rows.get('iran')?.area_km2).toBe(1_648_195);
		expect(rows.get('china')?.population).toBe(1_408_975_000);
		expect(rows.get('russia')?.area_km2).toBe(17_098_242);
		expect(rows.get('singapore')?.area_km2).toBe(728);
		expect(rows.get('united-states')?.population).toBe(340_110_988);
	});
});

describe('national traits', () => {
	it('gives every country exactly two traits that exist in the catalogue', async () => {
		const rows = await profiles();

		for (const [countryId, pair] of Object.entries(COUNTRY_TRAITS)) {
			expect(pair).toHaveLength(2);
			for (const traitId of pair) expect(findTrait(traitId)).toBeTruthy();

			const row = rows.get(countryId);
			expect(row).toBeTruthy();
			expect(JSON.parse(row?.traits ?? '[]')).toEqual([...pair]);
		}
		expect(Object.keys(COUNTRY_TRAITS)).toHaveLength(40);
	});

	it('keeps every trait on the same power budget', () => {
		expect(TRAITS).toHaveLength(80);
		for (const trait of TRAITS) {
			expect(Math.abs(traitPower(trait) - TRAIT_POWER)).toBeLessThanOrEqual(TRAIT_POWER_TOLERANCE);
		}

		for (const [countryId, pair] of Object.entries(COUNTRY_TRAITS)) {
			const total = pair.reduce((sum, id) => sum + traitPower(findTrait(id)!), 0);
			expect(Math.abs(total - TRAIT_POWER * 2), countryId).toBeLessThanOrEqual(TRAIT_POWER_TOLERANCE * 2);
		}
	});

	it('gives every country a different pair and every trait a different name', () => {
		const pairs = Object.values(COUNTRY_TRAITS).map((pair) => [...pair].sort().join('|'));
		expect(new Set(pairs).size).toBe(pairs.length);
		expect(new Set(TRAITS.map((trait) => trait.nameFa)).size).toBe(TRAITS.length);
	});
});

describe('the sheet in the API', () => {
	it('publishes the profile and both traits of a country', async () => {
		const response = await api('/api/countries');
		const iran = response.body.countries.find((country: { id: string }) => country.id === 'iran');

		expect(iran.profile.population).toBe(91_567_738);
		expect(iran.profile.areaKm2).toBe(1_648_195);
		expect(iran.profile.climate).toBe('arid');
		expect(iran.profile.regime).toBe('theocracy');
		expect(iran.traits.map((trait: { id: string }) => trait.id)).toEqual(['persian-missiles', 'strait-control']);
		expect(iran.effects.damagePct).toBe(12);
		expect(iran.effects.incomePct).toBe(6);
		expect(iran.effects.taxPct).toBe(6);
	});

	it('shows the capital of the player and the tax its people pay', async () => {
		const player = await join('Sara', 'iran');
		const me = await api('/api/me', { token: player.token });

		expect(me.body.capitalCountryId).toBe('iran');
		expect(me.body.capital.id).toBe('iran');
		expect(me.body.capital.population).toBe(91_567_738);
		expect(me.body.capital.traits).toHaveLength(2);
		expect(me.body.taxPerDay).toBeGreaterThan(0);
		expect(me.body.incomePerDay).toBe(me.body.taxPerDay);
		expect(me.body.countries[0].isCapital).toBe(true);
	});

	it('starts a country with a sovereign fund with more money', async () => {
		const player = await join('Sara', 'france');
		const me = await api('/api/me', { token: player.token });

		// France's diplomatic influence pays 24% of the starting money up front.
		expect(me.body.money).toBe(620_000_000);
	});
});

describe('traits in the shop', () => {
	it('sells a missile cheaper to the country that builds them', async () => {
		const player = await join('Sara', 'japan');
		const shop = await api('/api/shop', { token: player.token });
		const missile = shop.body.items.find((item: { id: string }) => item.id === 'missile_1');

		expect(missile.basePrice).toBeGreaterThan(missile.price);

		const purchase = await buy(player.token, 'missile_1', 2);
		expect(purchase.status).toBe(201);
		expect(purchase.body.cost).toBe(missile.price * 2);
	});

	it('charges the catalogue price to a country without an arms industry', async () => {
		const player = await join('Sara', 'iran');
		const shop = await api('/api/shop', { token: player.token });
		const missile = shop.body.items.find((item: { id: string }) => item.id === 'missile_1');

		expect(missile.price).toBe(missile.basePrice);
	});

	it('keeps the plain catalogue for a visitor without a token', async () => {
		const shop = await api('/api/shop');
		const missile = shop.body.items.find((item: { id: string }) => item.id === 'missile_1');

		expect(missile.price).toBeGreaterThan(0);
		expect(missile.basePrice).toBeUndefined();
	});
});

describe('traits in war', () => {
	it('captures a resistant country only once it drops below its resistance', async () => {
		const attacker = await join('Ali', 'iran');
		await join('Sara', 'poland');
		// Poland resists 12%: with 5000 integrity it falls below 600, not at zero.
		await env.DB.prepare('UPDATE countries SET integrity = 700 WHERE id = ?').bind('poland').run();

		await buy(attacker.token, 'missile_1', 1);
		const battle = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'poland', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		expect(battle.status).toBe(201);

		const landed = await landStrikes(attacker.token);
		const report = landed.body.landed[0];
		expect(report.damage).toBe(134);
		// 566 is below Poland's 600 resistance, so the country changes hands.
		expect(report.captured).toBe(true);
		expect(report.integrityAfter).toBe(5_000);
	});

	it('does not capture a country without resistance at the same integrity', async () => {
		const attacker = await join('Ali', 'iran');
		await join('Sara', 'canada');
		await env.DB.prepare('UPDATE countries SET integrity = 700 WHERE id = ?').bind('canada').run();

		await buy(attacker.token, 'missile_1', 1);
		const battle = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'canada', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		expect(battle.status).toBe(201);

		const landed = await landStrikes(attacker.token);
		const report = landed.body.landed[0];
		expect(report.integrityAfter).toBe(566);
		expect(report.captured).toBe(false);
	});

	it('removes a player who loses their last country, inventory included', async () => {
		const attacker = await join('Ali', 'iran');
		const defender = await join('Sara', 'canada');
		await buy(defender.token, 'missile_1', 1);
		await env.DB.prepare('UPDATE countries SET integrity = 10 WHERE id = ?').bind('canada').run();

		await buy(attacker.token, 'missile_1', 1);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'canada', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		const landed = await landStrikes(attacker.token);
		const report = landed.body.landed[0];
		expect(report.captured).toBe(true);
		expect(report.defenderEliminated).toBe(true);

		expect((await api('/api/me', { token: defender.token })).status).toBe(401);
		const players = await env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE id = ?')
			.bind(defender.id)
			.first<{ n: number }>();
		const inventory = await env.DB.prepare('SELECT COUNT(*) AS n FROM inventory WHERE player_id = ?')
			.bind(defender.id)
			.first<{ n: number }>();
		expect(players?.n).toBe(0);
		expect(inventory?.n).toBe(0);
	});

	it('moves the capital to another country when the capital falls', async () => {
		const attacker = await join('Ali', 'iran');
		const defender = await join('Sara', 'japan');
		// Sara also holds Canada, so the fall of Japan does not end her game.
		await env.DB.prepare('UPDATE countries SET owner_id = ? WHERE id = ?').bind(defender.id, 'canada').run();
		await env.DB.prepare('UPDATE countries SET integrity = 10 WHERE id = ?').bind('japan').run();

		await buy(attacker.token, 'missile_1', 1);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		const landed = await landStrikes(attacker.token);

		expect(landed.body.landed[0].defenderEliminated).toBe(false);
		const me = await api('/api/me', { token: defender.token });
		expect(me.status).toBe(200);
		expect(me.body.capitalCountryId).toBe('canada');
		expect(me.body.countries.map((country: { id: string }) => country.id)).toEqual(['canada']);
	});
});
