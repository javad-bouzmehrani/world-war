import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { EVENT_TEMPLATES, eventContextOf, eligibleTemplates, respondToEvent, spawnEvent, tickEvents } from '../src/services/events';
import type { EventContext, EventTemplate } from '../src/event-catalogue';
import { api, join, useFreshDatabase } from './helpers';

useFreshDatabase();

const AT = 1_800_000_000;

function templateOf(id: string): EventTemplate {
	const found = EVENT_TEMPLATES.find((entry) => entry.id === id);
	if (!found) throw new Error(`Template ${id} missing`);
	return found;
}

async function contextOf(countryId: string, at = AT): Promise<EventContext> {
	const ctx = await eventContextOf(env.DB, countryId, at);
	if (!ctx) throw new Error(`No context for ${countryId}`);
	return ctx;
}

async function playerRow(playerId: string) {
	const row = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(playerId).first<Record<string, unknown>>();
	return row as never;
}

async function refineryHealth(countryId: string): Promise<number> {
	const row = await env.DB.prepare(
		"SELECT MIN(health) AS health FROM country_assets WHERE country_id = ? AND kind = 'refinery'",
	)
		.bind(countryId)
		.first<{ health: number | null }>();
	return row?.health ?? 100;
}

describe('the event catalogue', () => {
	it('is large, unique and every template is answerable', () => {
		const ids = EVENT_TEMPLATES.map((entry) => entry.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(EVENT_TEMPLATES.length).toBeGreaterThanOrEqual(40);
		expect(new Set(EVENT_TEMPLATES.map((entry) => entry.kind)).size).toBeGreaterThanOrEqual(5);
		expect(EVENT_TEMPLATES.filter((entry) => entry.scope === 'world').length).toBeGreaterThanOrEqual(5);

		const sample: EventContext = {
			countryId: 'iran',
			countryNameFa: 'ایران',
			profile: { climate: 'arid', regime: 'republic', region: 'middle-east', gdpPerCapita: 4_500, areaKm2: 1_648_195, traitIds: [] },
			population: 91_000_000,
			happiness: 50,
			money: 500_000_000,
			ownerId: 'p1',
			atWar: false,
			month: 7,
			inflationBp: 0,
			provinces: 9,
		};
		for (const template of EVENT_TEMPLATES) {
			expect(template.cooldownDays).toBeGreaterThan(0);
			expect(template.titleFa.length).toBeGreaterThan(0);
			expect(template.bodyFa(sample).length).toBeGreaterThan(0);
			expect(Object.keys(template.effects(sample)).length).toBeGreaterThan(0);
			const choices = template.choices(sample);
			expect(choices.length).toBeGreaterThan(0);
			expect(new Set(choices.map((choice) => choice.id)).size).toBe(choices.length);
		}
	});

	it('follows the real world: an earthquake belt, a democracy, a poor country', async () => {
		const iran = await contextOf('iran');
		const britain = await contextOf('united-kingdom');
		expect(templateOf('earthquake').match(iran)).toBe(true);
		expect(templateOf('earthquake').match(britain)).toBe(false);

		expect(templateOf('drought').match(iran)).toBe(true);
		expect(templateOf('wildfire').match(britain)).toBe(false);

		const germany = await contextOf('germany');
		const saudi = await contextOf('saudi-arabia');
		expect(templateOf('election').match(germany)).toBe(true);
		expect(templateOf('election').match(saudi)).toBe(false);
		expect(templateOf('cholera').match(saudi)).toBe(false);

		const afghanistan = await contextOf('afghanistan');
		expect(templateOf('cholera').match(afghanistan)).toBe(true);
		expect(templateOf('antibiotic-resistance').match(afghanistan)).toBe(false);
	});
});

describe('an event lands and changes the country', () => {
	it('an earthquake breaks infrastructure and kills people', async () => {
		const player = await join('roya', 'iran');
		const before = await api('/api/me', { token: player.token });
		const healthBefore = await refineryHealth('iran');

		const event = await spawnEvent(env.DB, { templateId: 'earthquake', countryId: 'iran', now: AT });

		expect(event.titleFa).toContain('زلزله');
		expect(event.choices.length).toBe(2);
		expect(event.scope).toBe('country');

		const after = await api('/api/me', { token: player.token });
		expect(after.body.people.population).toBeLessThan(before.body.people.population);
		expect(after.body.people.happiness).toBeLessThan(before.body.people.happiness);
		expect(await refineryHealth('iran')).toBeLessThan(healthBefore);
	});

	it('refuses a country the condition does not cover', async () => {
		await join('kamran', 'united-kingdom');
		await expect(spawnEvent(env.DB, { templateId: 'earthquake', countryId: 'united-kingdom', now: AT })).rejects.toThrow(
			/condition/,
		);
	});
});

describe('answering an event', () => {
	it('buys the vaccine, sells it abroad and closes the window', async () => {
		const player = await join('nazanin', 'iran');
		const event = await spawnEvent(env.DB, { templateId: 'virus-outbreak', countryId: 'iran', now: AT });
		const before = await api('/api/me', { token: player.token });

		const result = await respondToEvent(
			env.DB,
			await playerRow(player.id),
			{ eventId: event.id, choiceId: 'vaccine' },
			AT + 60,
		);

		expect(result.cost).toBeGreaterThan(0);
		expect(result.effects.moneyPct).toBe(10);
		// paid the labs, then sold vaccine: richer than before the answer.
		expect(result.money).toBeGreaterThan(before.body.money);

		const closed = await env.DB.prepare('SELECT resolved_at, resolved_by FROM world_events WHERE id = ?')
			.bind(event.id)
			.first<{ resolved_at: number; resolved_by: string }>();
		expect(closed?.resolved_by).toBe(player.id);

		await expect(
			respondToEvent(env.DB, await playerRow(player.id), { eventId: event.id, choiceId: 'quarantine' }, AT + 120),
		).rejects.toThrow(/already been answered/);
	});

	it('rejects an answer that is not on the list and one it cannot pay for', async () => {
		await join('omid', 'iran');
		const event = await spawnEvent(env.DB, { templateId: 'earthquake', countryId: 'iran', now: AT });

		await expect(
			respondToEvent(env.DB, await playerRow((await join('sepehr', 'germany')).id), { eventId: event.id, choiceId: 'relief' }, AT),
		).rejects.toThrow(/do not hold/);

		const iranPlayer = await env.DB.prepare("SELECT * FROM players WHERE capital_country_id = 'iran'").first<Record<string, unknown>>();
		await expect(
			respondToEvent(env.DB, iranPlayer as never, { eventId: event.id, choiceId: 'nope' }, AT),
		).rejects.toThrow(/No such answer/);
	});
});

describe('world events', () => {
	it('hurt importers and enrich oil exporters in the same tick', async () => {
		const saudi = await join('hassan', 'saudi-arabia');
		const germany = await join('lena', 'germany');
		const saudiBefore = await api('/api/me', { token: saudi.token });
		const germanyBefore = await api('/api/me', { token: germany.token });

		const event = await spawnEvent(env.DB, { templateId: 'oil-price-shock', countryId: 'saudi-arabia', now: AT });
		expect(event.scope).toBe('world');

		const saudiAfter = await api('/api/me', { token: saudi.token });
		const germanyAfter = await api('/api/me', { token: germany.token });
		expect(saudiAfter.body.money).toBeGreaterThan(saudiBefore.body.money);
		expect(germanyAfter.body.money).toBeLessThan(germanyBefore.body.money);

		// Both sides of the world see it at their desk.
		const desk = await api('/api/events', { token: germany.token });
		expect(desk.body.world.some((row: { id: string }) => row.id === event.id)).toBe(true);
	});
});

describe('the engine', () => {
	it('does not repeat an event before its cooldown is over', async () => {
		await join('tara', 'iran');
		const ctx = await contextOf('iran');
		await spawnEvent(env.DB, { templateId: 'earthquake', countryId: 'iran', now: AT });

		const soon = await eligibleTemplates(env.DB, ctx, AT + 3_600);
		expect(soon.some((entry) => entry.id === 'earthquake')).toBe(false);

		const later = await eligibleTemplates(env.DB, ctx, AT + 46 * 86_400);
		expect(later.some((entry) => entry.id === 'earthquake')).toBe(true);
	});

	it('files at most one round of events per interval', async () => {
		await join('darya', 'iran');
		await env.DB.prepare('UPDATE event_state SET world_last_at = ?, country_last_at = ? WHERE id = 1')
			.bind(AT - 4 * 86_400, AT - 2 * 86_400)
			.run();

		const first = await tickEvents(env.DB, AT);
		expect(first).toBeGreaterThanOrEqual(0);
		expect(first).toBeLessThanOrEqual(3);

		const second = await tickEvents(env.DB, AT + 60);
		expect(second).toBe(0);
	});

	it('serves open events with their answers over HTTP', async () => {
		const player = await join('shirin', 'iran');
		const event = await spawnEvent(env.DB, { templateId: 'earthquake', countryId: 'iran', now: AT });

		const desk = await api('/api/events', { token: player.token });
		expect(desk.status).toBe(200);
		const open = desk.body.country.find((row: { id: string }) => row.id === event.id);
		expect(open).toBeTruthy();
		expect(open.choices.map((choice: { id: string }) => choice.id)).toEqual(['relief', 'local']);
		expect(open.answered).toBe(false);

		const answer = await api(`/api/events/${event.id}/respond`, {
			method: 'POST',
			token: player.token,
			body: { choiceId: 'relief' },
		});
		expect(answer.status).toBe(200);
		expect(answer.body.outcomeFa.length).toBeGreaterThan(0);

		const after = await api('/api/events', { token: player.token });
		expect(after.body.country.some((row: { id: string }) => row.id === event.id)).toBe(false);
		expect(after.body.recent.some((row: { id: string }) => row.id === event.id)).toBe(true);
	});
});
