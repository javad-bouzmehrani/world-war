/**
 * Ground offensives. A country is not taken from the air: it is taken province
 * by province by an army that actually got there. An army is lifted by
 * helicopter, rolled over a border in armoured carriers, or shipped in by a
 * carrier group — each with its own price, how much it can carry, and how long
 * the trip takes. What leaves is a convoy; what arrives fights.
 */

import {
	GROUND_HELICOPTER_RANGE_KM,
	GROUND_MAX_LIFTS,
	GROUND_MODES,
	GROUND_MODE_BY_ID,
	LAND_BORDERS,
	type GroundModeSpec,
} from '../config';
import { baseCountryId } from '../country-ids';
import { findCountry, listInventory, type PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { hasPort } from '../sea-route';
import { countryGeo } from './country-geo';
import { servicesFor } from './infrastructure';
import { satelliteOf } from './logistics';
import { peopleOf, mobilization } from './people';
import { profileOfCountry } from './profiles';
import { distanceKm } from './statecraft';
import { invade } from './war';

export type GroundMode = 'helicopter' | 'apc' | 'carrier';

export interface GroundUnitRow {
	id: string;
	player_id: string;
	home_country: string;
	target_country: string;
	target_province: string;
	mode: GroundMode;
	troops: number;
	tanks: number;
	cost: number;
	depart_at: number;
	arrive_at: number;
	resolved_at: number | null;
	won: number | null;
	created_at: number;
}

export interface GroundUnitView {
	id: string;
	mode: GroundMode;
	modeFa: string;
	countryId: string;
	provinceId: string;
	troops: number;
	tanks: number;
	cost: number;
	departAt: number;
	arriveAt: number;
	progress: number;
	mine: boolean;
	/** Red contacts seen through a reconnaissance satellite never name a target. */
	from: [number, number] | null;
	to: [number, number] | null;
	/** Only the owner sees where its own army is heading. */
	route: [number, number][] | null;
	label: string | null;
}

export interface GroundModeView extends GroundModeSpec {
	/** What a full lift carries, so the desk can show the ceiling. */
	label: string;
}

export function groundMode(id: string): GroundModeSpec {
	const mode = GROUND_MODE_BY_ID.get(id as GroundMode);
	if (!mode) throw badRequest('شیوهٔ اعزام را درست انتخاب کن.');
	return mode;
}

export function groundModeViews(): GroundModeView[] {
	return GROUND_MODES.map((mode) => ({ ...mode, label: `${mode.nameFa} · ${mode.capacity.toLocaleString('en-US')} سرباز` }));
}

/** What this lift costs: soldiers by the thousand plus every tank on board. */
export function costOf(mode: GroundModeSpec, troops: number, tanks: number): number {
	return Math.round((troops / 1000) * mode.pricePer1000 + Math.max(0, tanks) * mode.tankPrice);
}

/** Travel time: the distance, at the speed of the lift, plus loading. */
export function travelSeconds(mode: GroundModeSpec, km: number): number {
	return Math.max(mode.minSeconds, Math.round(mode.handlingSeconds + (km / mode.speedKmPerSecond) * 1));
}

async function geoOf(db: D1Database, countryId: string): Promise<{ lat: number; lon: number } | null> {
	return countryGeo(db, countryId);
}

function borderOf(from: string, to: string): boolean {
	// The border table is exported for freight; the same borders hold armies.
	const a = baseCountryId(from);
	const b = baseCountryId(to);
	return (LAND_BORDERS[a] ?? []).includes(b) || (LAND_BORDERS[b] ?? []).includes(a);
}

function tanksInInventory(inventory: { itemId: string; quantity: number }[]): number {
	return inventory.filter((entry) => entry.itemId.startsWith('tank')).reduce((sum, entry) => sum + entry.quantity, 0);
}

function reachProblem(mode: GroundModeSpec, home: string, target: string, km: number): string | null {
	if (mode.id === 'helicopter' && km > GROUND_HELICOPTER_RANGE_KM) {
		return `هلیکوپتر بیش از ${GROUND_HELICOPTER_RANGE_KM.toLocaleString('en-US')} کیلومتر برد ندارد؛ ناوگروه بفرست.`;
	}
	if (mode.id === 'apc' && !borderOf(home, target)) {
		return 'نفربر زرهی فقط از مرز زمینی می‌گذرد؛ این کشور مرز مشترک ندارد.';
	}
	if (mode.id === 'carrier' && !hasPort(target)) {
		return 'این کشور بندر و راه دریایی ندارد؛ ناوگروه نمی‌تواند پیاده شود.';
	}
	return null;
}

/**
 * Send an army. It costs money now, it validates that the lift is real, and it
 * lands later — at which point `resolveDueGround` calls `invade` for it.
 */
export async function launchGround(
	db: D1Database,
	player: PlayerRow,
	input: { countryId: string; provinceId: string; mode: string; troops: number; tanks: number },
	now: number,
): Promise<GroundUnitView> {
	const homeId = player.capital_country_id;
	if (!homeId) throw conflict('برای اعزام نیرو اول باید کشور داشته باشی.');
	const mode = groundMode(input.mode);
	const country = await findCountry(db, input.countryId);
	if (!country) throw notFound('کشور پیدا نشد.');
	if (input.countryId === homeId) throw badRequest('به کشور خودت حمله نمی‌کنی.');

	const province = await db
		.prepare('SELECT id, country_id, occupied_by FROM country_provinces WHERE id = ? AND country_id = ?')
		.bind(input.provinceId, input.countryId)
		.first<{ id: string; country_id: string; occupied_by: string | null }>();
	if (!province) throw notFound('استان پیدا نشد.');
	if (province.occupied_by === player.id) throw badRequest('این استان از قبل مال تو است.');

	const troops = Math.floor(input.troops);
	const tanks = Math.floor(input.tanks ?? 0);
	if (!Number.isFinite(troops) || troops <= 0) throw badRequest('تعداد سرباز را درست وارد کن.');
	if (troops > mode.capacity) {
		throw badRequest(`${mode.nameFa} در هر سفر حداکثر ${mode.capacity.toLocaleString('en-US')} سرباز می‌برد.`);
	}
	if (!Number.isFinite(tanks) || tanks < 0) throw badRequest('تعداد تانک را درست وارد کن.');

	const profile = await profileOfCountry(db, homeId);
	if (!profile) throw notFound('کشور خودت پیدا نشد.');
	const people = await peopleOf(db, profile, now);
	const pier = await db
		.prepare("SELECT 1 AS ok FROM country_provinces WHERE country_id = ? AND occupied_by = ? LIMIT 1")
		.bind(input.countryId, player.id)
		.first<{ ok: number }>();

	const underway = await db
		.prepare('SELECT COALESCE(SUM(troops), 0) AS troops, COALESCE(SUM(tanks), 0) AS tanks, COUNT(*) AS lifts FROM ground_units WHERE player_id = ? AND resolved_at IS NULL')
		.bind(player.id)
		.first<{ troops: number; tanks: number; lifts: number }>();
	if ((underway?.lifts ?? 0) >= GROUND_MAX_LIFTS) {
		throw conflict(`بیش از ${GROUND_MAX_LIFTS} اعزام هم‌زمان نمی‌شود؛ اول یکی برسد.`);
	}
	if (troops > mobilization(people.population) - (underway?.troops ?? 0)) {
		throw badRequest('این تعداد سرباز در دسترس نیست؛ بخشی از نیرو در راه است.');
	}
	const inventory = await listInventory(db, player.id);
	const freeTanks = tanksInInventory(inventory) - (underway?.tanks ?? 0);
	if (tanks > freeTanks) throw badRequest('این تعداد تانک در انبار نداری.');

	const from = await geoOf(db, homeId);
	const to = await geoOf(db, input.countryId);
	if (!from || !to) throw notFound('مختصات جغرافیایی این کشور ثبت نشده است.');
	const km = (await distanceKm(db, homeId, input.countryId)) ?? 0;
	const problem = !pier ? reachProblem(mode, homeId, input.countryId, km) : null;
	if (problem) throw badRequest(problem);
	// A carrier group sails from a harbour: bomb the home ports and the army
	// has no way to load its tanks, however close the target is.
	if (!pier && mode.id === 'carrier' && !(await servicesFor(db, homeId)).sea) {
		throw badRequest('بندرهای کشور خودت از کار افتاده‌اند؛ ناوگروه نمی‌تواند بارگیری کند.');
	}

	const cost = costOf(mode, troops, tanks);
	if (player.money < cost) throw insufficientFunds('پول کافی برای این اعزام نداری.');
	const departAt = now;
	const arriveAt = departAt + travelSeconds(mode, km);

	const id = `gnd-${crypto.randomUUID().slice(0, 8)}`;
	await db
		.prepare(
			`INSERT INTO ground_units (id, player_id, home_country, target_country, target_province, mode, troops, tanks, cost, depart_at, arrive_at, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(id, player.id, homeId, input.countryId, input.provinceId, mode.id, troops, tanks, cost, departAt, arriveAt, now)
		.run();
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(cost, player.id).run();

	return toGroundView(
		{
			id,
			player_id: player.id,
			home_country: homeId,
			target_country: input.countryId,
			target_province: input.provinceId,
			mode: mode.id,
			troops,
			tanks,
			cost,
			depart_at: departAt,
			arrive_at: arriveAt,
			resolved_at: null,
			won: null,
			created_at: now,
		},
		true,
		from,
		to,
		now,
	);
}

function toGroundView(
	row: GroundUnitRow,
	mine: boolean,
	from: { lat: number; lon: number } | null,
	to: { lat: number; lon: number } | null,
	now: number,
): GroundUnitView {
	const span = Math.max(1, row.arrive_at - row.depart_at);
	const progress = Math.min(1, Math.max(0, (now - row.depart_at) / span));
	const mode = GROUND_MODE_BY_ID.get(row.mode);
	return {
		id: row.id,
		mode: row.mode,
		modeFa: mode?.nameFa ?? row.mode,
		countryId: row.target_country,
		provinceId: row.target_province,
		troops: row.troops,
		tanks: row.tanks,
		cost: row.cost,
		departAt: row.depart_at,
		arriveAt: row.arrive_at,
		progress,
		mine,
		from: mine ? [from!.lon, from!.lat] : null,
		to: mine ? [to!.lon, to!.lat] : null,
		route: mine && from && to ? [[from.lon, from.lat], [to.lon, to.lat]] : null,
		label: mine ? `${mode?.nameFa ?? row.mode} · ${row.troops.toLocaleString('en-US')} سرباز` : null,
	};
}

/** The player's own convoys, in the air, on the road and at sea. */
export async function groundUnitsOfPlayer(db: D1Database, playerId: string, now: number): Promise<GroundUnitView[]> {
	const rows = await db
		.prepare('SELECT * FROM ground_units WHERE player_id = ? AND resolved_at IS NULL ORDER BY arrive_at')
		.bind(playerId)
		.all<GroundUnitRow>();
	const geo = new Map<string, { lat: number; lon: number } | null>();
	for (const row of rows.results) {
		for (const countryId of [row.home_country, row.target_country]) {
			if (!geo.has(countryId)) geo.set(countryId, await geoOf(db, countryId));
		}
	}
	return rows.results.map((row) =>
		toGroundView(row, true, geo.get(row.home_country) ?? null, geo.get(row.target_country) ?? null, now),
	);
}

/**
 * The reconnaissance layer. Whoever bought the recon bird sees every army on
 * the move as a red contact — but never whose province it is heading for.
 */
export async function groundContacts(db: D1Database, playerId: string, now: number): Promise<GroundUnitView[]> {
	const recon = await satelliteOf(db, playerId, 'recon');
	if (!recon.owned) return [];
	const rows = await db
		.prepare('SELECT * FROM ground_units WHERE player_id <> ? AND resolved_at IS NULL ORDER BY arrive_at')
		.bind(playerId)
		.all<GroundUnitRow>();
	const out: GroundUnitView[] = [];
	for (const row of rows.results) {
		const from = await geoOf(db, row.home_country);
		const to = await geoOf(db, row.target_country);
		if (!from || !to) continue;
		const view = toGroundView(row, true, from, to, now);
		out.push({ ...view, mine: false, countryId: '', provinceId: '', route: null, label: null });
	}
	return out;
}

/** Convoys whose landing time has passed, oldest first. */
export async function dueGroundUnits(db: D1Database, now: number, limit = 10): Promise<GroundUnitRow[]> {
	const rows = await db
		.prepare('SELECT * FROM ground_units WHERE resolved_at IS NULL AND arrive_at <= ? ORDER BY arrive_at LIMIT ?')
		.bind(now, limit)
		.all<GroundUnitRow>();
	return rows.results;
}

async function markResolved(db: D1Database, id: string, now: number, won: boolean): Promise<void> {
	await db
		.prepare('UPDATE ground_units SET resolved_at = ?, won = ? WHERE id = ?')
		.bind(now, won ? 1 : 0, id)
		.run();
}

/**
 * Land every convoy whose time has come. Each one fights with the army it
 * carried; a lift that cannot fight any more is simply spent.
 */
export async function resolveDueGround(db: D1Database, now: number): Promise<number> {
	const due = await dueGroundUnits(db, now);
	let landed = 0;
	for (const row of due) {
		const player = await db.prepare('SELECT * FROM players WHERE id = ?').bind(row.player_id).first<PlayerRow>();
		if (!player) {
			await markResolved(db, row.id, now, false);
			continue;
		}
		try {
			const result = await invade(
				db,
				player,
				{ countryId: row.target_country, provinceId: row.target_province, tanks: row.tanks, troops: row.troops },
				now,
			);
			await markResolved(db, row.id, now, result.won);
			landed += 1;
		} catch {
			// The army was spent by the time it arrived: the lift is over.
			await markResolved(db, row.id, now, false);
		}
	}
	return landed;
}

/** The whole ground desk for one player. */
export async function groundStateOf(
	db: D1Database,
	player: PlayerRow,
	now: number,
): Promise<{ modes: GroundModeView[]; units: GroundUnitView[]; contacts: GroundUnitView[]; reconOwned: boolean }> {
	const recon = await satelliteOf(db, player.id, 'recon');
	return {
		modes: groundModeViews(),
		units: await groundUnitsOfPlayer(db, player.id, now),
		contacts: recon.owned ? await groundContacts(db, player.id, now) : [],
		reconOwned: recon.owned,
	};
}

export type { GroundModeSpec };
