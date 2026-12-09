import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { spawnNews } from '../src/services/news';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

const now = () => Math.floor(Date.now() / 1000);

async function me(token: string) {
	return api('/api/me', { token });
}

describe('world news', () => {
	it('shaves a slice off every mine owner when the world slips into recession', async () => {
		const player = await join('Ali', 'iran');
		await buy(player.token, 'mine_gold', 1);
		const before = (await me(player.token)).body;
		expect(before.mineIncomePerDay).toBeGreaterThan(0);

		await spawnNews(env.DB, { templateId: 'global-recession', now: now(), severity: 2 });

		const after = (await me(player.token)).body;
		expect(after.mineIncomePerDay).toBe(Math.round(before.mineIncomePerDay * 0.8));
	});

	it('leaves a country story to the country it names', async () => {
		const iran = await join('Ali', 'iran');
		const singapore = await join('Sara', 'singapore');
		const iranBefore = (await me(iran.token)).body;
		const singaporeBefore = (await me(singapore.token)).body;

		await spawnNews(env.DB, { templateId: 'strike', now: now(), severity: 2, countryId: 'iran' });

		const iranAfter = (await me(iran.token)).body;
		const singaporeAfter = (await me(singapore.token)).body;
		// A general strike costs Iran 30% of its tax take.
		expect(iranAfter.taxPerDay).toBe(Math.round(iranBefore.taxPerDay * 0.7));
		expect(singaporeAfter.taxPerDay).toBe(singaporeBefore.taxPerDay);
		expect(singaporeAfter.taxRateCents).toBe(singaporeBefore.taxRateCents);
	});

	it('drops the integrity of a country the moment an earthquake is filed', async () => {
		await join('Ali', 'iran');
		const before = (await api('/api/countries/iran')).body;

		await spawnNews(env.DB, { templateId: 'earthquake', now: now(), severity: 2, countryId: 'iran' });

		const after = (await api('/api/countries/iran')).body;
		expect(after.integrity).toBe(before.integrity - Math.floor((before.maxIntegrity * 12) / 100));
	});

	it('stops touching the country once the story has run its course', async () => {
		const player = await join('Ali', 'iran');
		const before = (await me(player.token)).body;

		await spawnNews(env.DB, { templateId: 'corruption-scandal', now: now(), severity: 2, countryId: 'iran' });
		expect((await me(player.token)).body.taxPerDay).toBe(Math.round(before.taxPerDay * 0.88));

		await env.DB.prepare('UPDATE news_events SET ends_at = ?').bind(now() - 1).run();

		expect((await me(player.token)).body.taxPerDay).toBe(before.taxPerDay);
	});

	it('makes missiles dearer when the chips run short', async () => {
		const player = await join('Ali', 'iran');
		const before = (await api('/api/shop', { token: player.token })).body.items.find(
			(item: { id: string }) => item.id === 'missile_1',
		).price as number;

		await spawnNews(env.DB, { templateId: 'chip-shortage', now: now(), severity: 2 });

		const after = (await api('/api/shop', { token: player.token })).body.items.find(
			(item: { id: string }) => item.id === 'missile_1',
		).price as number;
		expect(after).toBe(Math.round(before * 1.2));
	});

	it('pushes world inflation up while an oil shock is running', async () => {
		await spawnNews(env.DB, { templateId: 'oil-shock', now: now(), severity: 2 });

		const market = await api('/api/market');

		expect(market.body.inflationBp).toBeGreaterThanOrEqual(150);
	});
});

describe('the news desk', () => {
	it('starts calm, so a fresh world has no headlines', async () => {
		await join('Ali', 'iran');

		const response = await api('/api/news');

		expect(response.status).toBe(200);
		expect(response.body.news).toEqual([]);
		expect(response.body.effects).toEqual({});
	});

	it('lists the running stories and what they do to the reader', async () => {
		await spawnNews(env.DB, { templateId: 'drought', now: now(), severity: 2 });
		const player = await join('Ali', 'iran');

		const response = await api('/api/news', { token: player.token });

		expect(response.status).toBe(200);
		expect(response.body.news).toHaveLength(1);
		expect(response.body.news[0].template).toBe('drought');
		expect(response.body.news[0].scope).toBe('world');
		expect(response.body.effects.taxPct).toBe(-15);
		expect(response.body.worldInflationBp).toBe(80);
	});

	it('files a war-economy story when a country changes hands', async () => {
		const attacker = await join('Attacker', 'iran');
		await join('Defender', 'japan');
		await buy(attacker.token, 'missile_1', 1);
		await env.DB.prepare('UPDATE countries SET integrity = 100 WHERE id = ?').bind('japan').run();

		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		const landed = await landStrikes(attacker.token);

		expect(landed.body.landed[0].captured).toBe(true);
		const story = await env.DB.prepare(
			"SELECT country_id, severity FROM news_events WHERE template = 'war-economy'",
		).first<{ country_id: string; severity: number }>();
		expect(story?.country_id).toBe('japan');
		expect(story?.severity).toBe(2);
	});
});
