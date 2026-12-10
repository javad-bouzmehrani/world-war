import {
	ALLIANCE_INTERCEPT_SHARE_BP,
	ALLIANCE_TANK_SUPPORT_BP,
	ALLIANCE_TANK_SUPPORT_MAX,
	BLOC_BETRAYAL_TRUST,
	BLOC_LOYALTY_TRUST_PER_DAY,
	BLOC_MIN_MEMBERS,
	SECONDS_PER_DAY,
	getItem,
} from '../config';
import { insideCountry } from '../geo';
import { relationOf, setTrust } from './diplomacy';

/**
 * The alliance as a fighting thing. A bloc used to be a name on a wall that
 * dragged its members into a war; now the flags in it cover each other: they
 * intercept what flies over their land, answer an attack with their own silos,
 * and put tanks in front of a member being invaded. Firing on a member breaks
 * the alliance and the trust behind it.
 */

export interface AllianceMate {
	playerId: string;
	countryId: string;
	name: string;
}

export interface Alliance {
	blocId: string;
	members: AllianceMate[];
	/** Two flags at least make an alliance; one alone covers nothing. */
	active: boolean;
}

interface MateRow {
	bloc_id: string;
	player_id: string;
	name: string;
	country_id: string | null;
}

const MATE_SQL = `SELECT m.bloc_id, m.player_id, p.name, c.id AS country_id
	FROM bloc_members m
	JOIN players p ON p.id = m.player_id
	LEFT JOIN countries c ON c.owner_id = p.id`;

async function ownerOf(db: D1Database, countryId: string): Promise<string | null> {
	const row = await db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(countryId).first<{ owner_id: string | null }>();
	return row?.owner_id ?? null;
}

/** The alliance a country's owner belongs to, with everyone who has land in it. */
export async function allianceOf(db: D1Database, countryId: string): Promise<Alliance | null> {
	const owner = await ownerOf(db, countryId);
	if (!owner) return null;
	const mine = await db
		.prepare('SELECT bloc_id FROM bloc_members WHERE player_id = ?')
		.bind(owner)
		.first<{ bloc_id: string }>();
	if (!mine) return null;
	const { results } = await db.prepare(`${MATE_SQL} WHERE m.bloc_id = ?`).bind(mine.bloc_id).all<MateRow>();
	const members = results
		.filter((row) => row.country_id)
		.map((row) => ({ playerId: row.player_id, countryId: row.country_id as string, name: row.name }));
	return { blocId: mine.bloc_id, members, active: members.length >= BLOC_MIN_MEMBERS };
}

/** Everyone else in the alliance who can still fight for it. */
export async function allianceMates(db: D1Database, countryId: string): Promise<AllianceMate[]> {
	const alliance = await allianceOf(db, countryId);
	if (!alliance || !alliance.active) return [];
	return alliance.members.filter((member) => member.countryId !== countryId);
}

/** True when the two countries fly the same flag. */
export async function sameAlliance(db: D1Database, a: string, b: string): Promise<boolean> {
	const ownerA = await ownerOf(db, a);
	const ownerB = await ownerOf(db, b);
	if (!ownerA || !ownerB || ownerA === ownerB) return false;
	const row = await db
		.prepare(
			`SELECT 1 AS hit FROM bloc_members ma
			 JOIN bloc_members mb ON mb.bloc_id = ma.bloc_id
			 WHERE ma.player_id = ? AND mb.player_id = ?`,
		)
		.bind(ownerA, ownerB)
		.first<{ hit: number }>();
	return Boolean(row);
}

/**
 * Firing on a member ends the attacker's membership on the spot, and the trust
 * it had with the country it hit drops by fifty. Returns true when the alliance
 * was broken this way.
 */
export async function betrayAlliance(
	db: D1Database,
	attackerCountryId: string,
	victimCountryId: string,
	now: number,
): Promise<boolean> {
	if (!(await sameAlliance(db, attackerCountryId, victimCountryId))) return false;
	const attacker = await ownerOf(db, attackerCountryId);
	const victim = await ownerOf(db, victimCountryId);
	if (!attacker || !victim) return false;
	await db.prepare('DELETE FROM bloc_members WHERE player_id = ?').bind(attacker).run();
	const rel = await relationOf(db, attackerCountryId, victimCountryId, now);
	await setTrust(db, attackerCountryId, victimCountryId, rel.trust - BLOC_BETRAYAL_TRUST, now);
	return true;
}

/**
 * Standing together builds trust: every full day an alliance stays together,
 * each pair of members grows closer by ten points, up to the cap. The bloc
 * keeps the date of its last payment so a tick can run more than once a day
 * without paying twice.
 */
export async function tickAllianceLoyalty(db: D1Database, now: number): Promise<number> {
	const { results: blocs } = await db
		.prepare('SELECT id, founder_id, created_at, last_loyalty_at FROM blocs')
		.all<{ id: string; founder_id: string; created_at: number; last_loyalty_at: number | null }>();
	let paid = 0;
	for (const bloc of blocs) {
		const since = bloc.last_loyalty_at ?? bloc.created_at;
		const days = Math.floor((now - since) / SECONDS_PER_DAY);
		if (days < 1) continue;
		const { results: rows } = await db
			.prepare(`${MATE_SQL} WHERE m.bloc_id = ?`)
			.bind(bloc.id)
			.all<MateRow>();
		const countries = rows.filter((row) => row.country_id).map((row) => row.country_id as string);
		if (countries.length < BLOC_MIN_MEMBERS) {
			await db.prepare('UPDATE blocs SET last_loyalty_at = ? WHERE id = ?').bind(since + days * SECONDS_PER_DAY, bloc.id).run();
			continue;
		}
		const gain = BLOC_LOYALTY_TRUST_PER_DAY * Math.min(days, 7);
		for (let i = 0; i < countries.length; i++) {
			for (let j = i + 1; j < countries.length; j++) {
				const rel = await relationOf(db, countries[i], countries[j], now);
				// setTrust writes both directions, so one call moves the pair together.
				await setTrust(db, countries[i], countries[j], rel.trust + gain, now);
			}
		}
		await db.prepare('UPDATE blocs SET last_loyalty_at = ? WHERE id = ?').bind(since + days * SECONDS_PER_DAY, bloc.id).run();
		paid += 1;
	}
	return paid;
}

export interface AllyBattery {
	tier: number;
	capacity: number;
	quantity: number;
	countryId: string;
}

/**
 * Air defences of the members whose land the salvo crosses. A missile passing
 * over an ally's sky is that ally's business too, so its batteries join the
 * interception before the warhead ever reaches the target.
 */
export async function allyInterceptors(
	db: D1Database,
	victimCountryId: string,
	attackerCountryId: string,
	path: readonly { lat: number; lon: number }[],
): Promise<AllyBattery[]> {
	const mates = await allianceMates(db, victimCountryId);
	if (mates.length === 0 || path.length === 0) return [];
	const batteries: AllyBattery[] = [];
	for (const mate of mates) {
		if (mate.countryId === attackerCountryId) continue;
		const crossed = path.some((point) => insideCountry(mate.countryId, point.lon, point.lat));
		if (!crossed) continue;
		const { results } = await db
			.prepare("SELECT item_id, quantity FROM inventory WHERE player_id = ? AND item_id LIKE 'defense_%' AND quantity > 0")
			.bind(mate.playerId)
			.all<{ item_id: string; quantity: number }>();
		for (const row of results) {
			const item = getItem(row.item_id);
			if (!item || item.kind !== 'defense' || !item.capacity) continue;
			const quantity = Math.floor((row.quantity * ALLIANCE_INTERCEPT_SHARE_BP) / 10000);
			if (quantity < 1) continue;
			batteries.push({ tier: item.tier ?? 1, capacity: item.capacity, quantity, countryId: mate.countryId });
		}
	}
	return batteries;
}

export interface TankSupport {
	armour: number;
	units: number;
	taken: { playerId: string; itemId: string; quantity: number }[];
}

/**
 * Tanks the alliance puts in front of a member being invaded, taken out of the
 * allies' own depots: a quarter of what each of them parks, and never more than
 * the cap, so the help cannot empty a friend's army.
 */
export async function allyTankSupport(
	db: D1Database,
	victimCountryId: string,
	attackerCountryId: string,
): Promise<TankSupport> {
	const mates = await allianceMates(db, victimCountryId);
	const support: TankSupport = { armour: 0, units: 0, taken: [] };
	if (mates.length === 0) return support;
	for (const mate of mates) {
		if (mate.countryId === attackerCountryId) continue;
		if (support.units >= ALLIANCE_TANK_SUPPORT_MAX) break;
		const { results } = await db
			.prepare("SELECT item_id, quantity FROM inventory WHERE player_id = ? AND item_id LIKE 'tank_%' AND quantity > 0")
			.bind(mate.playerId)
			.all<{ item_id: string; quantity: number }>();
		for (const row of results) {
			const item = getItem(row.item_id);
			if (!item || item.kind !== 'tank' || !item.armor) continue;
			const room = ALLIANCE_TANK_SUPPORT_MAX - support.units;
			const sending = Math.min(room, Math.floor((row.quantity * ALLIANCE_TANK_SUPPORT_BP) / 10000));
			if (sending < 1) continue;
			support.units += sending;
			support.armour += item.armor * sending;
			support.taken.push({ playerId: mate.playerId, itemId: row.item_id, quantity: sending });
		}
	}
	return support;
}

/** Take the promised tanks out of the allies' depots once the battle is set. */
export async function takeTankSupport(db: D1Database, support: TankSupport): Promise<void> {
	if (support.taken.length === 0) return;
	await db.batch(
		support.taken.map((row) =>
			db
				.prepare('UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE player_id = ? AND item_id = ?')
				.bind(row.quantity, row.playerId, row.itemId),
		),
	);
}
