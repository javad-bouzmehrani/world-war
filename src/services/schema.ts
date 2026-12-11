/**
 * Does this database actually have what the code expects? A deploy can land
 * before its migration, and D1 answers a missing table with a plain error that
 * would otherwise reach the player as a blank "server had a problem". `/api/health`
 * reports it, and the router turns it into a message that says what to run.
 */

import { findCountry, findPlayer } from '../db';
import { getCountrySummary } from './countries';

export interface SchemaHealth {
	rooms: boolean;
	roomMembers: boolean;
	roomMessages: boolean;
	playersRoom: boolean;
	accountsRoom: boolean;
	ok: boolean;
}

const PROBES: { key: Exclude<keyof SchemaHealth, 'ok'>; sql: string }[] = [
	{ key: 'rooms', sql: 'SELECT 1 AS ok FROM rooms LIMIT 1' },
	{ key: 'roomMembers', sql: 'SELECT 1 AS ok FROM room_members LIMIT 1' },
	{ key: 'roomMessages', sql: 'SELECT 1 AS ok FROM room_messages LIMIT 1' },
	{ key: 'playersRoom', sql: 'SELECT room_id FROM players LIMIT 1' },
	{ key: 'accountsRoom', sql: 'SELECT active_room_id, solo_player_id FROM accounts LIMIT 1' },
];

export async function schemaHealth(db: D1Database): Promise<SchemaHealth> {
	const health: SchemaHealth = {
		rooms: false,
		roomMembers: false,
		roomMessages: false,
		playersRoom: false,
		accountsRoom: false,
		ok: false,
	};
	for (const probe of PROBES) {
		try {
			await db.prepare(probe.sql).all();
			health[probe.key] = true;
		} catch {
			health[probe.key] = false;
		}
	}
	health.ok = PROBES.every((probe) => health[probe.key]);
	return health;
}

export interface SignInHealth {
	checked: number;
	broken: string[];
}

/**
 * Would a commander who already has an account get in? Sign-in reads the player,
 * the country and the country sheet, so a row missing in any of them is the whole
 * of the "server had a problem" a returning player sees. This walks that path
 * read-only for a few real accounts and names the step that fails, without
 * touching a session or a row.
 */
export async function signInHealth(db: D1Database, now: number, limit = 5): Promise<SignInHealth> {
	const accounts = await db
		.prepare('SELECT id, player_id FROM accounts WHERE player_id IS NOT NULL LIMIT ?')
		.bind(limit)
		.all<{ id: string; player_id: string }>();
	const broken: string[] = [];
	for (const account of accounts.results) {
		let step = 'player';
		try {
			const player = await findPlayer(db, account.player_id);
			if (!player) {
				broken.push(step);
				continue;
			}
			step = 'country';
			const country = player.capital_country_id
				? await findCountry(db, player.capital_country_id)
				: null;
			if (!country) {
				broken.push(step);
				continue;
			}
			step = 'summary';
			await getCountrySummary(db, country.id, now);
		} catch {
			broken.push(step);
		}
	}
	return { checked: accounts.results.length, broken };
}
