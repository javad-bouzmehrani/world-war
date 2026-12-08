/**
 * The event engine. The world throws disasters, elections, outbreaks and booms
 * at a country; each one lands with an immediate effect, stays open for a few
 * days, and offers answers that cost money and change the outcome. A memory of
 * what hit which country keeps the catalogue from repeating itself.
 */

import {
	EVENT_COUNTRY_CHANCE,
	EVENT_COUNTRY_INTERVAL_SECONDS,
	EVENT_HISTORY_SECONDS,
	EVENT_MAX_OPEN_WORLD,
	EVENT_RESPONSE_WINDOW_SECONDS,
	EVENT_WORLD_INTERVAL_SECONDS,
	SECONDS_PER_DAY,
} from '../config';
import {
	NATURE_HEALTH_EVENTS,
	type EventChoice,
	type EventContext,
	type EventEffects,
	type EventKind,
	type EventScope,
	type EventTemplate,
} from '../event-catalogue';
import { SOCIAL_WORLD_EVENTS } from '../event-catalogue-social';
import { MODERN_EVENTS } from '../event-catalogue-extra';
import { findCountry, type PlayerRow } from '../db';
import { badRequest, conflict, forbidden, insufficientFunds, notFound } from '../http/errors';
import { changeWorldStanding } from './diplomacy';
import { peopleOf } from './people';
import { capitalProfile, profileOfCountry } from './profiles';

export const EVENT_TEMPLATES: EventTemplate[] = [...NATURE_HEALTH_EVENTS, ...SOCIAL_WORLD_EVENTS, ...MODERN_EVENTS];
export const EVENT_TEMPLATE_COUNT = EVENT_TEMPLATES.length;

export interface EventRow {
	id: string;
	template: string;
	kind: EventKind;
	scope: EventScope;
	country_id: string | null;
	severity: number;
	title_fa: string;
	body_fa: string;
	effects: string;
	choices: string;
	started_at: number;
	expires_at: number;
	resolved_at: number | null;
	resolved_by: string | null;
}

export interface EventView {
	id: string;
	template: string;
	kind: EventKind;
	scope: EventScope;
	countryId: string | null;
	severity: number;
	titleFa: string;
	bodyFa: string;
	effects: EventEffects;
	choices: EventChoice[];
	startedAt: number;
	expiresAt: number;
	resolvedAt: number | null;
	answered: boolean;
}

/** A deterministic little generator so a world tick is reproducible hour to hour. */
export function seededRandom(seed: number): () => number {
	let state = (seed >>> 0) || 1;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 4294967296;
	};
}

function pickWeighted<T extends { weight: number }>(items: T[], random: () => number): T | null {
	const total = items.reduce((sum, item) => sum + item.weight, 0);
	if (total <= 0) return null;
	let ticket = random() * total;
	for (const item of items) {
		ticket -= item.weight;
		if (ticket <= 0) return item;
	}
	return items[items.length - 1] ?? null;
}

async function moneyOf(db: D1Database, playerId: string): Promise<number> {
	const row = await db.prepare('SELECT money FROM players WHERE id = ?').bind(playerId).first<{ money: number }>();
	return row?.money ?? 0;
}

/** Everything a condition can look at, read fresh from D1. */
export async function eventContextOf(db: D1Database, countryId: string, now: number): Promise<EventContext | null> {
	const country = await findCountry(db, countryId);
	if (!country) return null;
	const profile = await profileOfCountry(db, countryId);
	if (!profile) return null;
	const people = await peopleOf(db, profile, now);
	const provinces = await db
		.prepare('SELECT COUNT(*) AS n FROM country_provinces WHERE country_id = ?')
		.bind(countryId)
		.first<{ n: number }>();
	const war = await db
		.prepare('SELECT COUNT(*) AS n FROM diplomacy_relations WHERE at_war = 1 AND (observer_id = ? OR subject_id = ?)')
		.bind(countryId, countryId)
		.first<{ n: number }>();
	const state = await db.prepare('SELECT inflation_bp FROM economy_state WHERE id = 1').first<{ inflation_bp: number }>();
	return {
		countryId,
		countryNameFa: country.name_fa || country.name,
		profile: {
			climate: profile.climate,
			regime: profile.regime,
			region: profile.region,
			gdpPerCapita: profile.gdpPerCapita,
			areaKm2: profile.areaKm2,
			traitIds: profile.traitIds,
		},
		population: people.population,
		happiness: people.happiness,
		money: country.owner_id ? await moneyOf(db, country.owner_id) : 0,
		ownerId: country.owner_id,
		atWar: (war?.n ?? 0) > 0,
		month: new Date(now * 1000).getUTCMonth() + 1,
		inflationBp: state?.inflation_bp ?? 0,
		provinces: provinces?.n ?? 0,
	};
}

async function memoryOf(db: D1Database, countryId: string): Promise<Map<string, number>> {
	const { results } = await db
		.prepare('SELECT template, last_at FROM event_memory WHERE country_id = ?')
		.bind(countryId)
		.all<{ template: string; last_at: number }>();
	return new Map(results.map((row) => [row.template, row.last_at]));
}

async function remember(db: D1Database, countryId: string, templateId: string, now: number): Promise<void> {
	await db
		.prepare(
			`INSERT INTO event_memory (country_id, template, last_at, times) VALUES (?, ?, ?, 1)
			 ON CONFLICT (country_id, template) DO UPDATE SET last_at = excluded.last_at, times = event_memory.times + 1`,
		)
		.bind(countryId, templateId, now)
		.run();
}

/** Which country events this country is allowed to get today. */
export async function eligibleTemplates(db: D1Database, ctx: EventContext, now: number): Promise<EventTemplate[]> {
	const memory = await memoryOf(db, ctx.countryId);
	const { results: openRows } = await db
		.prepare("SELECT DISTINCT template FROM world_events WHERE scope = 'country' AND country_id = ? AND resolved_at IS NULL AND expires_at > ?")
		.bind(ctx.countryId, now)
		.all<{ template: string }>();
	const open = new Set(openRows.map((row) => row.template));
	return EVENT_TEMPLATES.filter(
		(template) =>
			template.scope === 'country' &&
			template.match(ctx) &&
			!open.has(template.id) &&
			now - (memory.get(template.id) ?? 0) >= template.cooldownDays * SECONDS_PER_DAY,
	);
}

async function eligibleWorldTemplates(db: D1Database, now: number): Promise<EventTemplate[]> {
	const memory = await memoryOf(db, '__world__');
	return EVENT_TEMPLATES.filter(
		(template) => template.scope === 'world' && now - (memory.get(template.id) ?? 0) >= template.cooldownDays * SECONDS_PER_DAY,
	);
}

/** Apply what an event or an answer does to one country. */
export async function applyEventEffects(
	db: D1Database,
	ctx: EventContext,
	effects: EventEffects,
	now: number,
): Promise<void> {
	if (effects.inflationBp) {
		await db.prepare('UPDATE economy_state SET inflation_bp = inflation_bp + ? WHERE id = 1').bind(effects.inflationBp).run();
	}
	if (effects.integrityPct) {
		await db
			.prepare(
				'UPDATE countries SET integrity = MAX(0, integrity - ROUND(max_integrity * ? / 100)), integrity_at = ? WHERE id = ?',
			)
			.bind(Math.max(0, Math.round(effects.integrityPct)), now, ctx.countryId)
			.run();
	}
	if (effects.assetsPct) {
		const damage = Math.round(effects.assetsPct);
		await db
			.prepare(
				`UPDATE country_assets SET health = MIN(100, MAX(0, health - ?)),
				 hits = hits + CASE WHEN ? > 0 THEN 1 ELSE 0 END,
				 destroyed_at = CASE WHEN health - ? <= 0 THEN ? ELSE destroyed_at END,
				 repaired_at = CASE WHEN ? < 0 THEN ? ELSE repaired_at END
				 WHERE country_id = ?`,
			)
			.bind(damage, damage, damage, now, damage, now, ctx.countryId)
			.run();
	}
	if (effects.happiness || effects.populationPct) {
		const profile = await profileOfCountry(db, ctx.countryId);
		if (profile) {
			const row = await peopleOf(db, profile, now);
			const change = Math.round((row.population * (effects.populationPct ?? 0)) / 100);
			const population = Math.max(1, row.population + change);
			const happiness = Math.max(0, Math.min(100, row.happiness + (effects.happiness ?? 0)));
			const casualties = row.casualties + Math.max(0, -change);
			await db
				.prepare('UPDATE country_people SET population = ?, happiness = ?, casualties = ? WHERE country_id = ?')
				.bind(population, happiness, casualties, ctx.countryId)
				.run();
		}
	}
	if (ctx.ownerId && (effects.money || effects.moneyPct)) {
		const money = await moneyOf(db, ctx.ownerId);
		const delta = Math.round((effects.money ?? 0) + (money * (effects.moneyPct ?? 0)) / 100);
		if (delta !== 0) {
			await db.prepare('UPDATE players SET money = MAX(0, money + ?) WHERE id = ?').bind(delta, ctx.ownerId).run();
		}
	}
	if (ctx.ownerId && effects.standing) {
		await changeWorldStanding(db, ctx.ownerId, Math.round(effects.standing), now);
	}
}

function eventView(row: EventRow, answered: boolean): EventView {
	return {
		id: row.id,
		template: row.template,
		kind: row.kind,
		scope: row.scope,
		countryId: row.country_id,
		severity: row.severity,
		titleFa: row.title_fa,
		bodyFa: row.body_fa,
		effects: JSON.parse(row.effects) as EventEffects,
		choices: JSON.parse(row.choices) as EventChoice[],
		startedAt: row.started_at,
		expiresAt: row.expires_at,
		resolvedAt: row.resolved_at,
		answered,
	};
}

export interface SpawnInput {
	templateId: string;
	/** The country it lands on; a world event uses it only to read the world. */
	countryId?: string;
	now: number;
}

/** Land one event now, with its effect applied. Also the door the admin uses. */
export async function spawnEvent(db: D1Database, input: SpawnInput): Promise<EventView> {
	const template = EVENT_TEMPLATES.find((entry) => entry.id === input.templateId);
	if (!template) throw badRequest(`Unknown event template: ${input.templateId}`);

	const now = input.now;
	const world = template.scope === 'world';
	let anchor = input.countryId ?? null;
	if (!anchor) {
		const first = await db.prepare('SELECT id FROM countries ORDER BY id LIMIT 1').first<{ id: string }>();
		anchor = first?.id ?? null;
	}
	if (!anchor) throw notFound('No country to attach the event to');
	const ctx = await eventContextOf(db, anchor, now);
	if (!ctx) throw notFound('Country not found');

	if (!world && template.match(ctx) === false) {
		throw badRequest(`The condition for ${template.id} is not met in ${ctx.countryId}`, { field: 'templateId' });
	}

	const id = `ev_${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
	const choices = template.choices(ctx);
	const effects: EventEffects = world ? {} : template.effects(ctx);

	await db
		.prepare(
			`INSERT INTO world_events (id, template, kind, scope, country_id, severity, title_fa, body_fa, effects, choices,
			 started_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			template.id,
			template.kind,
			template.scope,
			world ? null : anchor,
			template.severity,
			template.titleFa,
			template.bodyFa(ctx),
			JSON.stringify(effects),
			JSON.stringify(choices),
			now,
			now + EVENT_RESPONSE_WINDOW_SECONDS,
		)
		.run();

	if (world) {
		// The whole world feels it, each country in its own way (an oil shock
		// enriches exporters and hurts importers in the same tick).
		const { results: owned } = await db
			.prepare('SELECT id FROM countries WHERE owner_id IS NOT NULL ORDER BY id')
			.all<{ id: string }>();
		for (const country of owned) {
			const own = await eventContextOf(db, country.id, now);
			if (!own) continue;
			await applyEventEffects(db, own, template.effects(own), now);
		}
		await remember(db, '__world__', template.id, now);
	} else {
		await applyEventEffects(db, ctx, effects, now);
		await remember(db, ctx.countryId, template.id, now);
	}

	const row = await db.prepare('SELECT * FROM world_events WHERE id = ?').bind(id).first<EventRow>();
	return eventView(row!, false);
}

/**
 * The daily tick: the world files an event every few days, and each country is
 * reached about once a day — the two countries that waited longest go first, so
 * nobody is starved and nobody is buried.
 */
export async function tickEvents(db: D1Database, now: number): Promise<number> {
	const clock = await db.prepare('SELECT * FROM event_state WHERE id = 1').first<{ world_last_at: number; country_last_at: number }>();
	if (!clock) return 0;
	let spawned = 0;

	if (now - clock.world_last_at >= EVENT_WORLD_INTERVAL_SECONDS) {
		const open = await db
			.prepare("SELECT COUNT(*) AS n FROM world_events WHERE scope = 'world' AND expires_at > ?")
			.bind(now)
			.first<{ n: number }>();
		if ((open?.n ?? 0) < EVENT_MAX_OPEN_WORLD) {
			const random = seededRandom(now + 17);
			const template = pickWeighted(await eligibleWorldTemplates(db, now), random);
			if (template) {
				await spawnEvent(db, { templateId: template.id, now });
				spawned++;
			}
		}
		await db.prepare('UPDATE event_state SET world_last_at = ? WHERE id = 1').bind(now).run();
		await db.prepare('DELETE FROM world_events WHERE started_at < ?').bind(now - EVENT_HISTORY_SECONDS).run();
	}

	if (now - clock.country_last_at >= EVENT_COUNTRY_INTERVAL_SECONDS) {
		const { results: waiting } = await db
			.prepare(
				`SELECT c.id AS id, MAX(e.started_at) AS last_at
				 FROM countries c
				 LEFT JOIN world_events e ON e.country_id = c.id AND e.scope = 'country'
				 WHERE c.owner_id IS NOT NULL
				 GROUP BY c.id
				 ORDER BY (last_at IS NOT NULL), last_at ASC
				 LIMIT 2`,
			)
			.all<{ id: string; last_at: number | null }>();

		for (const country of waiting) {
			if (now - (country.last_at ?? 0) < EVENT_COUNTRY_INTERVAL_SECONDS) continue;
			const random = seededRandom(now + country.id.length * 7 + 3);
			if (random() > EVENT_COUNTRY_CHANCE) continue;
			const ctx = await eventContextOf(db, country.id, now);
			if (!ctx) continue;
			const template = pickWeighted(await eligibleTemplates(db, ctx, now), random);
			if (!template) continue;
			await spawnEvent(db, { templateId: template.id, countryId: country.id, now });
			spawned++;
		}
		await db.prepare('UPDATE event_state SET country_last_at = ? WHERE id = 1').bind(now).run();
	}

	return spawned;
}

export interface ResolveInput {
	eventId: string;
	choiceId: string;
}

export interface ResolveResult {
	eventId: string;
	choiceId: string;
	outcomeFa: string;
	cost: number;
	effects: EventEffects;
	money: number;
}

/** Answer an event: pay its price, take its consequence, close the window. */
export async function respondToEvent(
	db: D1Database,
	player: PlayerRow,
	input: ResolveInput,
	now: number,
): Promise<ResolveResult> {
	const row = await db.prepare('SELECT * FROM world_events WHERE id = ?').bind(input.eventId).first<EventRow>();
	if (!row) throw notFound('Event not found');
	if (row.expires_at <= now) throw conflict('This event has already passed');

	const choices = JSON.parse(row.choices) as EventChoice[];
	const choice = choices.find((entry) => entry.id === input.choiceId);
	if (!choice) throw badRequest(`No such answer to ${row.template}`, { field: 'choiceId' });

	let countryId: string | null;
	if (row.scope === 'country') {
		if (row.resolved_at) throw conflict('This event has already been answered');
		const owned = await db
			.prepare('SELECT id FROM countries WHERE id = ? AND owner_id = ?')
			.bind(row.country_id, player.id)
			.first<{ id: string }>();
		if (!owned) throw forbidden('This event belongs to a country you do not hold');
		countryId = owned.id;
	} else {
		const answered = await db
			.prepare('SELECT 1 AS y FROM event_responses WHERE event_id = ? AND player_id = ?')
			.bind(row.id, player.id)
			.first<{ y: number }>();
		if (answered) throw conflict('You have already answered this event');
		const home = await capitalProfile(db, player);
		countryId = home?.countryId ?? null;
	}
	if (!countryId) throw badRequest('You hold no country to answer from');

	const ctx = await eventContextOf(db, countryId, now);
	if (!ctx) throw notFound('Country not found');

	const cost = Math.round((choice.cost ?? 0) + (ctx.money * (choice.costPct ?? 0)) / 100);
	if (cost > ctx.money) {
		throw insufficientFunds(`This answer costs $${cost.toLocaleString('en-US')} and you have $${ctx.money.toLocaleString('en-US')}`);
	}

	if (choice.effects) await applyEventEffects(db, ctx, choice.effects, now);
	const money = (await moneyOf(db, player.id)) - cost;
	if (cost > 0) await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(cost, player.id).run();

	await db
		.prepare('INSERT INTO event_responses (event_id, player_id, choice_id, outcome_fa, at) VALUES (?, ?, ?, ?, ?)')
		.bind(row.id, player.id, choice.id, choice.outcomeFa, now)
		.run();
	if (row.scope === 'country') {
		await db.prepare('UPDATE world_events SET resolved_at = ?, resolved_by = ? WHERE id = ?').bind(now, player.id, row.id).run();
	}

	return { eventId: row.id, choiceId: choice.id, outcomeFa: choice.outcomeFa, cost, effects: choice.effects ?? {}, money };
}

export interface EventDesk {
	world: EventView[];
	country: EventView[];
	recent: EventView[];
}

/** The event desk of one player: what is open, what it already answered, what passed. */
export async function eventsFor(db: D1Database, player: PlayerRow, now: number): Promise<EventDesk> {
	const { results: open } = await db
		.prepare(
			`SELECT * FROM world_events
			 WHERE expires_at > ?
			   AND (scope = 'world' OR country_id IN (SELECT id FROM countries WHERE owner_id = ?))
			 ORDER BY started_at DESC LIMIT 40`,
		)
		.bind(now, player.id)
		.all<EventRow>();
	const { results: answers } = await db
		.prepare('SELECT event_id FROM event_responses WHERE player_id = ?')
		.bind(player.id)
		.all<{ event_id: string }>();
	const answered = new Set(answers.map((row) => row.event_id));

	const { results: recent } = await db
		.prepare(
			`SELECT * FROM world_events
			 WHERE started_at > ?
			   AND (country_id IN (SELECT id FROM countries WHERE owner_id = ?)
			        OR id IN (SELECT event_id FROM event_responses WHERE player_id = ?))
			 ORDER BY started_at DESC LIMIT 15`,
		)
		.bind(now - EVENT_HISTORY_SECONDS, player.id, player.id)
		.all<EventRow>();

	const view = (row: EventRow) => eventView(row, answered.has(row.id));
	const openWorld = open.filter((row) => row.scope === 'world');
	const openCountry = open.filter((row) => row.scope === 'country' && row.resolved_at === null);
	const stillOpen = new Set([...openWorld, ...openCountry].map((row) => row.id));
	return {
		world: openWorld.map(view),
		country: openCountry.map(view),
		recent: recent.filter((row) => !stillOpen.has(row.id)).map(view),
	};
}
