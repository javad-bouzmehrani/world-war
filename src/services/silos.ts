import {
	MISSILE_SILO_CAPACITY,
	RADAR_SATELLITE_PRICE,
	RADAR_SATELLITE_TECH,
} from '../config';
import type { PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';

/**
 * Missile silos. Every bought missile needs somewhere to hide: silos fill up
 * 30 airframes at a time, each one buried at a secret point of the owner's
 * country that the game picks when the silo is dug. A silo shows on the focus
 * map only to its owner, or to whoever flies a Lacrosse radar satellite over
 * the country.
 */

export interface SiloRow {
	id: string;
	player_id: string;
	country_id: string;
	capacity: number;
	lat: number;
	lon: number;
	created_at: number;
}

export interface SiloView {
	id: string;
	mine: boolean;
	lat: number;
	lon: number;
	capacity: number;
	stored: number;
}

/** Deterministic jitter inside ±1.2° so a secret stays put once it is picked. */
function siloPoint(baseLat: number, baseLon: number, seed: string): { lat: number; lon: number } {
	let hash = 2166136261;
	for (let i = 0; i < seed.length; i++) {
		hash ^= seed.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	const angle = ((hash >>> 0) % 360) * (Math.PI / 180);
	const radius = (((hash >>> 9) % 1000) / 1000) * 1.2;
	return {
		lat: Math.max(-83, Math.min(83, baseLat + Math.sin(angle) * radius)),
		lon: baseLon + Math.cos(angle) * radius * 1.6,
	};
}

async function countryPoint(db: D1Database, countryId: string): Promise<{ lat: number; lon: number }> {
	const row = await db
		.prepare('SELECT lat, lon FROM country_geo WHERE country_id = ?')
		.bind(countryId)
		.first<{ lat: number; lon: number }>();
	if (!row) throw notFound('Country geometry not found');
	return row;
}

export async function silosOfPlayer(db: D1Database, playerId: string): Promise<SiloRow[]> {
	const { results } = await db
		.prepare('SELECT * FROM missile_silos WHERE player_id = ? ORDER BY created_at, id')
		.bind(playerId)
		.all<SiloRow>();
	return results;
}

export interface SiloAllocation {
	created: SiloRow[];
	updated: number;
}

/**
 * After a purchase, dig every silo the new arsenal needs. Existing silos fill
 * first; the remainder opens the next one, automatically, at a fresh secret
 * point of the player's country.
 */
export async function allocateSilos(
	db: D1Database,
	player: PlayerRow,
	missileDelta: number,
	now: number,
): Promise<SiloAllocation | null> {
	if (missileDelta <= 0 || !player.capital_country_id) return null;
	const countryId = player.capital_country_id;
	const point = await countryPoint(db, countryId);
	const existing = await silosOfPlayer(db, player.id);
	const openCapacity = existing.reduce((total, silo) => total + silo.capacity, 0);
	const currentMissiles = await missilesOwned(db, player.id);
	const needed = currentMissiles;
	if (needed <= openCapacity) return null;

	const created: SiloRow[] = [];
	let covered = openCapacity;
	while (covered < needed) {
		const id = `silo-${crypto.randomUUID().slice(0, 8)}`;
		const spot = siloPoint(point.lat, point.lon, id + countryId);
		const row: SiloRow = {
			id,
			player_id: player.id,
			country_id: countryId,
			capacity: MISSILE_SILO_CAPACITY,
			lat: spot.lat,
			lon: spot.lon,
			created_at: now,
		};
		await db
			.prepare(
				'INSERT INTO missile_silos (id, player_id, country_id, capacity, lat, lon, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
			)
			.bind(row.id, row.player_id, row.country_id, row.capacity, row.lat, row.lon, row.created_at)
			.run();
		created.push(row);
		covered += row.capacity;
	}
	return { created, updated: existing.length };
}

async function missilesOwned(db: D1Database, playerId: string): Promise<number> {
	const { results } = await db
		.prepare(
			`SELECT SUM(i.quantity) AS total
			 FROM inventory i
			 WHERE i.player_id = ? AND i.item_id LIKE 'missile_%'`,
		)
		.bind(playerId)
		.all<{ total: number | null }>();
	return results[0]?.total ?? 0;
}

/** Silos of one country, seen by one viewer. Secrets stay secrets. */
export async function siloViews(
	db: D1Database,
	countryId: string,
	viewer: PlayerRow | null,
): Promise<SiloView[]> {
	const { results } = await db
		.prepare('SELECT * FROM missile_silos WHERE country_id = ? ORDER BY created_at, id')
		.bind(countryId)
		.all<SiloRow>();
	if (!results.length) return [];
	const viewerOwns = results.some((silo) => silo.player_id === viewer?.id);
	const radarFlying = viewer
		? (await db
				.prepare("SELECT bought_at FROM satellites WHERE player_id = ? AND kind = 'radar-imaging'")
				.bind(viewer.id)
				.first<{ bought_at: number }>()) !== null
		: false;
	if (!viewerOwns && !radarFlying) return [];

	const perOwner = new Map<string, number>();
	for (const silo of results) {
		perOwner.set(silo.player_id, (perOwner.get(silo.player_id) ?? 0) + 1);
	}
	const storedPerOwner = new Map<string, number>();
	const owners = [...new Set(results.map((silo) => silo.player_id))];
	for (const owner of owners) {
		storedPerOwner.set(owner, await missilesOwned(db, owner));
	}

	const seenPerOwner = new Map<string, number>();
	return results.map((silo) => {
		const stored = storedPerOwner.get(silo.player_id) ?? 0;
		const seen = seenPerOwner.get(silo.player_id) ?? 0;
		seenPerOwner.set(silo.player_id, seen + silo.capacity);
		return {
			id: silo.id,
			mine: silo.player_id === viewer?.id,
			lat: silo.lat,
			lon: silo.lon,
			capacity: silo.capacity,
			stored: Math.max(0, Math.min(silo.capacity, stored - seen)),
		};
	});
}

/** Buy the Lacrosse radar satellite: research first, then a heavy invoice. */
export async function buyRadarSatellite(db: D1Database, player: PlayerRow, now: number): Promise<{ boughtAt: number }> {
	const done = await db
		.prepare('SELECT completed_at FROM research WHERE player_id = ? AND tech_id = ?')
		.bind(player.id, RADAR_SATELLITE_TECH)
		.first<{ completed_at: number | null }>();
	if (!done?.completed_at) throw badRequest('اول پژوهش «تصویربرداری مداری» را کامل کن.');
	const existing = await db
		.prepare("SELECT bought_at FROM satellites WHERE player_id = ? AND kind = 'radar-imaging'")
		.bind(player.id)
		.first<{ bought_at: number }>();
	if (existing) throw conflict('ماهوارهٔ رادار داری.');
	if (player.money < RADAR_SATELLITE_PRICE) throw insufficientFunds();
	const homeId = player.capital_country_id;
	if (!homeId) throw conflict('برای خرید ماهواره اول باید کشور داشته باشی.');
	await db
		.prepare("INSERT INTO satellites (player_id, kind, country_id, bought_at) VALUES (?, 'radar-imaging', ?, ?)")
		.bind(player.id, homeId, now)
		.run();
	await db
		.prepare('UPDATE players SET money = money - ? WHERE id = ?')
		.bind(RADAR_SATELLITE_PRICE, player.id)
		.run();
	return { boughtAt: now };
}
