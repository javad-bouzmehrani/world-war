/**
 * Does this database actually have what the code expects? A deploy can land
 * before its migration, and D1 answers a missing table with a plain error that
 * would otherwise reach the player as a blank "server had a problem". `/api/health`
 * reports it, and the router turns it into a message that says what to run.
 */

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
