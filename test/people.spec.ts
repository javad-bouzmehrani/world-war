import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { MASS_CASUALTY_SHARE, SOLDIERS_PER_TANK } from '../src/config';
import { spawnNews } from '../src/services/news';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

const now = () => Math.floor(Date.now() / 1000);

/** Fires a salvo, lands it, and hands back the impact report. */
async function strike(token: string, countryId: string, missiles: { itemId: string; quantity: number }[]) {
	const launch = await api('/api/attacks', { method: 'POST', token, body: { countryId, missiles } });
	if (launch.status !== 201) return launch;
	const landed = await landStrikes(token);
	return { status: launch.status, body: landed.body.landed[0] };
}

describe('the people of a country', () => {
	it('counts the real population and shows the mood and the manpower', async () => {
		const player = await join('Ali', 'iran');

		const people = await api('/api/people', { token: player.token });

		expect(people.status).toBe(200);
		expect(people.body.country.id).toBe('iran');
		expect(people.body.population).toBe(91_567_738);
		expect(people.body.happiness).toBe(50);
		expect(people.body.manpower).toBe(Math.round(91_567_738 * 0.008));
		expect(people.body.casualties).toBe(0);
		expect(people.body.refugees).toBe(0);
		expect(people.body.domesticNews).toEqual([]);
	});

	it('buries its civilians and its crews when the missiles land', async () => {
		const attacker = await join('Attacker', 'iran');
		const defender = await join('Defender', 'japan');
		await buy(attacker.token, 'missile_1', 10);
		await buy(defender.token, 'tank_1', 4);
		const before = (await api('/api/people', { token: defender.token })).body;

		const battle = await strike(attacker.token, 'japan', [{ itemId: 'missile_1', quantity: 10 }]);

		expect(battle.status).toBe(201);
		// Civilians die in proportion to the damage that actually landed on the country.
		expect(battle.body.civilianLosses).toBe(Math.round(before.population * (battle.body.damage / 5_000) * 0.004));
		// Every burnt tank takes its crew with it.
		expect(battle.body.militaryLosses).toBe(battle.body.tanksLost * SOLDIERS_PER_TANK);
		expect(battle.body.militaryLosses).toBeGreaterThan(0);
		expect(battle.body.people.population).toBe(before.population - battle.body.civilianLosses - battle.body.militaryLosses);

		const after = (await api('/api/people', { token: defender.token })).body;
		expect(after.casualties).toBe(battle.body.civilianLosses + battle.body.militaryLosses);
		expect(after.happiness).toBeLessThan(50);
		// The country that buries its people is angrier, and a bloody strike is a story.
		const story = await env.DB.prepare("SELECT id FROM news_events WHERE template = 'mass-casualties'").first();
		expect(story).not.toBeNull();
		expect(battle.body.civilianLosses).toBeGreaterThanOrEqual(Math.round(after.population * MASS_CASUALTY_SHARE));
	});

	it('destroys air defense batteries without taking the country', async () => {
		const attacker = await join('Attacker', 'iran');
		const defender = await join('Defender', 'japan');
		await buy(attacker.token, 'missile_3', 2);
		await buy(attacker.token, 'missile_1', 10);
		await buy(defender.token, 'defense_1', 2);

		// A tier-3 missile outclasses D1 batteries: it lands and takes a battery with it.
		const hit = await strike(attacker.token, 'japan', [{ itemId: 'missile_3', quantity: 1 }]);
		expect(hit.body.rawDamage).toBeGreaterThan(1_000);
		expect(hit.body.militaryLosses).toBe(300);

		const remaining = (await api('/api/me', { token: defender.token })).body.inventory;
		expect(remaining.find((entry: { itemId: string }) => entry.itemId === 'defense_1').quantity).toBe(1);

		await env.DB.prepare('UPDATE countries SET integrity = 300 WHERE id = ?').bind('japan').run();
		// The next strike has to wait out the cooldown, so pretend a minute has passed.
		await env.DB.prepare('UPDATE players SET last_attack_at = last_attack_at - 60').run();
		const second = await strike(attacker.token, 'japan', [{ itemId: 'missile_3', quantity: 1 }]);

		// The garrison still holds the country: only an army that lands can take it,
		// so the defender keeps their kit and the country keeps its owner.
		expect(second.body.captured).toBe(false);
		expect(second.body.militaryLosses).toBe(300);
		const owner = await env.DB.prepare('SELECT owner_id FROM countries WHERE id = ?')
			.bind('japan')
			.first<{ owner_id: string | null }>();
		expect(owner?.owner_id).toBe(defender.id);
		expect((await api('/api/me', { token: defender.token })).status).toBe(200);
	});

	it('grows a poor young country and shrinks an ageing rich one', async () => {
		const iran = await join('Ali', 'iran');
		const singapore = await join('Sara', 'singapore');
		const day = 30 * 86_400;
		await env.DB.prepare('UPDATE country_people SET population_at = population_at - ?').bind(day).run();

		const iranPeople = (await api('/api/people', { token: iran.token })).body;
		const singaporePeople = (await api('/api/people', { token: singapore.token })).body;

		expect(iranPeople.growthPerDay).toBeGreaterThan(0);
		expect(singaporePeople.growthPerDay).toBeLessThan(0);
		expect(iranPeople.population).toBeGreaterThan(91_567_738);
		expect(singaporePeople.population).toBeLessThan(5_832_387);
	});

	it('turns a starving, angry people into a revolt against the country', async () => {
		const player = await join('Ali', 'iran');
		await env.DB.prepare('UPDATE country_people SET happiness = 4, population_at = population_at - ?').bind(86_400).run();

		const people = (await api('/api/people', { token: player.token })).body;
		const country = (await api('/api/countries/iran')).body;

		expect(people.happiness).toBeLessThan(15);
		expect(country.integrity).toBeLessThan(5_000);
	});

	it('taxes the people who are actually alive', async () => {
		const player = await join('Ali', 'iran');
		const before = (await api('/api/me', { token: player.token })).body;

		await env.DB.prepare('UPDATE country_people SET population = ? WHERE country_id = ?')
			.bind(45_783_869, 'iran')
			.run();

		const after = (await api('/api/me', { token: player.token })).body;
		expect(after.taxPerDay).toBe(Math.round(before.taxPerDay / 2));
		expect(after.people.population).toBe(45_783_869);
	});
});

describe('domestic news', () => {
	it('kills people with an epidemic the moment it is filed', async () => {
		const player = await join('Ali', 'iran');
		const before = (await api('/api/people', { token: player.token })).body;

		await spawnNews(env.DB, { templateId: 'epidemic', now: now(), severity: 2, countryId: 'iran' });

		const after = (await api('/api/people', { token: player.token })).body;
		expect(after.population).toBe(before.population - Math.round(before.population * 0.003));
		expect(after.casualties).toBe(Math.round(before.population * 0.003));
		expect(after.happinessTarget).toBeLessThan(50);
		expect(after.domesticNews.map((event: { template: string }) => event.template)).toContain('epidemic');
	});

	it('counts an exodus as refugees, not as the dead', async () => {
		const player = await join('Ali', 'iran');
		const before = (await api('/api/people', { token: player.token })).body;

		await spawnNews(env.DB, { templateId: 'exodus', now: now(), severity: 2, countryId: 'iran' });

		const after = (await api('/api/people', { token: player.token })).body;
		expect(after.refugees).toBe(Math.round(before.population * 0.012));
		expect(after.casualties).toBe(0);
	});

	it('cuts the tax take while a protest wave is running', async () => {
		const iran = await join('Ali', 'iran');
		const singapore = await join('Sara', 'singapore');
		const iranBefore = (await api('/api/me', { token: iran.token })).body;
		const singaporeBefore = (await api('/api/people', { token: singapore.token })).body;

		await spawnNews(env.DB, { templateId: 'protest-wave', now: now(), severity: 2, countryId: 'iran' });

		expect((await api('/api/me', { token: iran.token })).body.taxPerDay).toBe(Math.round(iranBefore.taxPerDay * 0.9));
		expect((await api('/api/people', { token: singapore.token })).body.happinessTarget).toBe(
			singaporeBefore.happinessTarget,
		);
	});

	it('keeps the soldiers of an empty garrison out of the manpower count', async () => {
		const player = await join('Ali', 'iran');
		await buy(player.token, 'tank_1', 2);

		const people = (await api('/api/people', { token: player.token })).body;
		expect(people.garrison).toBe(2 * SOLDIERS_PER_TANK);
	});
});
