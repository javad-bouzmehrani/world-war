import { resolveDueStrikes } from './combat';
import { tickAllianceLoyalty } from './alliance';
import { tickEvents } from './events';
import { resolveDueGround } from './ground';
import { tickShipments } from './logistics';
import { tickNews } from './news';

/** What one heartbeat of the world did, so the log of a cron run says something. */
export interface WorldTick {
	now: number;
	strikes: number;
	ground: number;
	shipments: number;
	news: number;
	events: number;
}

/**
 * The world's heartbeat. The cron trigger calls it every minute, so a salvo
 * lands, a convoy arrives and the news moves on even while nobody has the game
 * open. Requests still call the same functions on their own paths, and each of
 * them claims its row before working on it, so a tick can never resolve the
 * same strike twice.
 */
export async function runWorldTick(db: D1Database, now: number): Promise<WorldTick> {
	const strikes = await resolveDueStrikes(db, now);
	const ground = await resolveDueGround(db, now);
	const shipments = await pendingShipments(db, now);
	await tickShipments(db, now);
	const news = await tickNews(db, now);
	const events = await tickEvents(db, now);
	// Every day an alliance stands together, its members grow closer.
	await tickAllianceLoyalty(db, now);
	return { now, strikes: strikes.length, ground, shipments, news: news.length, events };
}

/** How many convoys the tick is about to land: tickShipments reports nothing back. */
async function pendingShipments(db: D1Database, now: number): Promise<number> {
	const row = await db
		.prepare("SELECT COUNT(*) AS n FROM shipments WHERE status = 'transit' AND arrive_at <= ?")
		.bind(now)
		.first<{ n: number }>();
	return row?.n ?? 0;
}
