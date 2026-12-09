/**
 * The news engine. A world event touches everybody; a country event touches only
 * the country it names (and everyone standing on it). `tickNews` writes new
 * headlines when their time has come, drops the ones that have expired, and
 * `newsEffectsFor` adds up what is active right now for one country.
 */

import {
	NEWS_COUNTRY_INTERVAL_SECONDS,
	NEWS_HISTORY_SECONDS,
	NEWS_MAX_ACTIVE_COUNTRY,
	NEWS_MAX_ACTIVE_WORLD,
	NEWS_SEVERITY_SCALE,
	NEWS_WORLD_INTERVAL_SECONDS,
} from '../config';
import type { NewsTemplate } from '../news-catalogue';
import { findTemplate, scaleEffects, templatesFor, type NewsEffects } from '../news-catalogue';
import { losePeople } from './people';
import { profileOfCountry } from './profiles';

export type { NewsEffects };

export interface NewsRow {
	id: string;
	template: string;
	kind: string;
	scope: string;
	country_id: string | null;
	severity: number;
	title_fa: string;
	body_fa: string;
	effects: string;
	started_at: number;
	ends_at: number;
}

export interface NewsEvent {
	id: string;
	template: string;
	kind: string;
	scope: 'world' | 'country';
	countryId: string | null;
	countryName: string | null;
	severity: number;
	titleFa: string;
	bodyFa: string;
	effects: NewsEffects;
	startedAt: number;
	endsAt: number;
}

export interface SpawnNewsInput {
	templateId: string;
	now: number;
	countryId?: string | null;
	severity?: number;
	/** How much to stretch the duration, for a bigger or smaller story. */
	durationScale?: number;
}

function toEvent(row: NewsRow, countryName: string | null = null): NewsEvent {
	let effects: NewsEffects = {};
	try {
		effects = JSON.parse(row.effects) as NewsEffects;
	} catch {
		effects = {};
	}
	return {
		id: row.id,
		template: row.template,
		kind: row.kind,
		scope: row.scope === 'country' ? 'country' : 'world',
		countryId: row.country_id,
		countryName,
		severity: row.severity,
		titleFa: row.title_fa,
		bodyFa: row.body_fa,
		effects,
		startedAt: row.started_at,
		endsAt: row.ends_at,
	};
}

/** Everything the world is reading right now, newest first. */
export async function activeNews(db: D1Database, now: number): Promise<NewsEvent[]> {
	const { results } = await db
		.prepare(
			`SELECT n.*, c.name AS country_name
			 FROM news_events n LEFT JOIN countries c ON c.id = n.country_id
			 WHERE n.started_at <= ? AND n.ends_at > ?
			 ORDER BY n.started_at DESC, n.title_fa`,
		)
		.bind(now, now)
		.all<NewsRow & { country_name: string | null }>();
	return results.map((row) => toEvent(row, row.country_name));
}

/** Writes one headline and, for a disaster, hits the country at once. */
export async function spawnNews(db: D1Database, input: SpawnNewsInput): Promise<NewsEvent> {
	const template = findTemplate(input.templateId);
	if (!template) throw new Error(`Unknown news template: ${input.templateId}`);
	const severity = Math.min(3, Math.max(1, input.severity ?? 2));
	const countryId = template.scope === 'country' ? (input.countryId ?? null) : null;
	if (template.scope === 'country' && !countryId) throw new Error(`News ${template.id} needs a country`);

	const effects = scaleEffects(template.effects, NEWS_SEVERITY_SCALE[severity] ?? 1);
	const duration = Math.round(template.durationSeconds * (input.durationScale ?? 1));
	const id = crypto.randomUUID();

	await db
		.prepare(
			`INSERT INTO news_events (id, template, kind, scope, country_id, severity, title_fa, body_fa, effects, started_at, ends_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			template.id,
			template.kind,
			template.scope,
			countryId,
			severity,
			template.titleFa,
			template.bodyFa,
			JSON.stringify(effects),
			input.now,
			input.now + duration,
		)
		.run();

	if (countryId && (effects.integrityPct || effects.populationPct)) {
		const profile = await profileOfCountry(db, countryId);
		if (effects.integrityPct) {
			await db
				.prepare(
					`UPDATE countries
					 SET integrity = MAX(0, integrity - CAST((max_integrity * ?) / 100 AS INTEGER)), integrity_at = ?
					 WHERE id = ?`,
				)
				.bind(effects.integrityPct, input.now, countryId)
				.run();
		}
		// A plague or a wave of emigration empties the country the moment it hits.
		if (profile && effects.populationPct) {
			await losePeople(db, {
				profile,
				share: Math.min(0.5, Math.abs(effects.populationPct) / 100),
				asRefugees: template.kind === 'politics',
				now: input.now,
			});
		}
	}

	const row: NewsRow = {
		id,
		template: template.id,
		kind: template.kind,
		scope: template.scope,
		country_id: countryId,
		severity,
		title_fa: template.titleFa,
		body_fa: template.bodyFa,
		effects: JSON.stringify(effects),
		started_at: input.now,
		ends_at: input.now + duration,
	};

	const country = countryId
		? await db.prepare('SELECT name FROM countries WHERE id = ?').bind(countryId).first<{ name: string }>()
		: null;
	return toEvent(row, country?.name ?? null);
}

/** A small deterministic generator, so the same moment always brings the same story. */
function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function pickTemplate(templates: NewsTemplate[], random: () => number): NewsTemplate {
	const pool = templates.filter((template) => template.weight > 0);
	const total = pool.reduce((sum, template) => sum + template.weight, 0);
	let roll = random() * total;
	for (const template of pool) {
		roll -= template.weight;
		if (roll <= 0) return template;
	}
	return pool[pool.length - 1] ?? templates[0];
}

interface NewsClock {
	world_last_at: number;
	country_last_at: number;
}

/** When each desk last filed a story. A world with no row yet starts calm now. */
async function newsClock(db: D1Database, now: number): Promise<NewsClock> {
	const row = await db
		.prepare('SELECT world_last_at, country_last_at FROM news_state WHERE id = 1')
		.first<NewsClock>();
	if (row) return row;
	await db
		.prepare('INSERT OR IGNORE INTO news_state (id, world_last_at, country_last_at) VALUES (1, ?, ?)')
		.bind(now, now)
		.run();
	return { world_last_at: now, country_last_at: now };
}

/**
 * The heartbeat of the news desk: the old stories leave, a new world story
 * arrives every few hours, and a country story lands on someone every few hours.
 * Called on every player action, so the quiet path costs two reads and stops.
 */
export async function tickNews(db: D1Database, now: number): Promise<NewsEvent[]> {
	const clock = await newsClock(db, now);
	const events = await activeNews(db, now);

	const worldActive = events.filter((event) => event.scope === 'world').length;
	const dueWorld = now - clock.world_last_at >= NEWS_WORLD_INTERVAL_SECONDS && worldActive < NEWS_MAX_ACTIVE_WORLD;
	const dueCountry =
		now - clock.country_last_at >= NEWS_COUNTRY_INTERVAL_SECONDS && events.length - worldActive < NEWS_MAX_ACTIVE_COUNTRY;
	if (!dueWorld && !dueCountry) return events;

	const random = seededRandom(Math.floor(now / 600));
	let filed = false;

	if (dueWorld) {
		const template = pickTemplate(templatesFor('world'), random);
		await spawnNews(db, { templateId: template.id, now, severity: 1 + Math.floor(random() * 3) });
		await db.prepare('UPDATE news_state SET world_last_at = ? WHERE id = 1').bind(now).run();
		filed = true;
	}

	if (dueCountry) {
		const { results: countries } = await db
			.prepare('SELECT id FROM countries WHERE owner_id IS NOT NULL ORDER BY id')
			.all<{ id: string }>();
		if (countries.length > 0) {
			const country = countries[Math.floor(random() * countries.length)];
			const template = pickTemplate(templatesFor('country'), random);
			await spawnNews(db, {
				templateId: template.id,
				now,
				countryId: country.id,
				severity: 1 + Math.floor(random() * 3),
			});
			filed = true;
		}
		await db.prepare('UPDATE news_state SET country_last_at = ? WHERE id = 1').bind(now).run();
	}

	if (!filed) return events;
	// Prune the history while the desk is already writing.
	await db.prepare('DELETE FROM news_events WHERE ends_at < ?').bind(now - NEWS_HISTORY_SECONDS).run();
	return activeNews(db, now);
}

/** Adds up the events that touch one country: all world news plus its own. */
export function newsEffectsFor(events: NewsEvent[], countryId: string | null): NewsEffects {
	const totals: NewsEffects = {};
	for (const event of events) {
		if (event.scope === 'country' && (!countryId || event.countryId !== countryId)) continue;
		for (const [key, value] of Object.entries(event.effects)) {
			if (key === 'commodityPct') continue;
			const numeric = value as number;
			const field = key as Exclude<keyof NewsEffects, 'commodityPct'>;
			totals[field] = (totals[field] ?? 0) + numeric;
		}
	}
	return totals;
}

/** How far the world's headlines push one commodity's price, in percent. */
export function commodityShockPct(events: NewsEvent[], commodityId: string): number {
	return events
		.filter((event) => event.scope === 'world')
		.reduce((sum, event) => sum + (event.effects.commodityPct?.[commodityId] ?? 0), 0);

}

/** Only world news moves the world price level; a local crisis stays local. */
export function worldInflationBp(events: NewsEvent[]): number {
	return events
		.filter((event) => event.scope === 'world')
		.reduce((sum, event) => sum + (event.effects.inflationBp ?? 0), 0);
}
