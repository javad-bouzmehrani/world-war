/**
 * Formal declarations of war. A declaration is public and free — it costs no
 * world standing and no trust — but it starts a one-day clock: nobody may fire
 * until it runs out, which gives the target time to move its batteries. Firing
 * without a declaration is a surprise attack and pays for itself.
 */

import { WAR_DECLARATION_NOTICE_SECONDS } from '../config';

export interface WarDeclaration {
	attackerId: string;
	targetCountry: string;
	declaredAt: number;
	readyAt: number;
	ready: boolean;
	secondsLeft: number;
}

function toDeclaration(row: { attacker_id: string; target_country: string; declared_at: number }, now: number): WarDeclaration {
	const readyAt = row.declared_at + WAR_DECLARATION_NOTICE_SECONDS;
	return {
		attackerId: row.attacker_id,
		targetCountry: row.target_country,
		declaredAt: row.declared_at,
		readyAt,
		ready: now >= readyAt,
		secondsLeft: Math.max(0, Math.ceil(readyAt - now)),
	};
}

/** The declaration an attacker already filed against this target, if any. */
export async function declarationFor(
	db: D1Database,
	attackerId: string,
	targetCountry: string,
	now: number,
): Promise<WarDeclaration | null> {
	const row = await db
		.prepare('SELECT attacker_id, target_country, declared_at FROM war_declarations WHERE attacker_id = ? AND target_country = ?')
		.bind(attackerId, targetCountry)
		.first<{ attacker_id: string; target_country: string; declared_at: number }>();
	return row ? toDeclaration(row, now) : null;
}

/** Files the declaration. Calling it twice keeps the first date, so the clock is honest. */
export async function fileDeclaration(
	db: D1Database,
	attackerId: string,
	targetCountry: string,
	now: number,
): Promise<WarDeclaration> {
	await db
		.prepare('INSERT OR IGNORE INTO war_declarations (attacker_id, target_country, declared_at) VALUES (?, ?, ?)')
		.bind(attackerId, targetCountry, now)
		.run();
	const declaration = await declarationFor(db, attackerId, targetCountry, now);
	if (!declaration) throw new Error('War declaration vanished after insert');
	return declaration;
}

/** Every declaration a player's countries have filed, newest first. */
export async function declarationsOf(db: D1Database, attackerId: string, now: number): Promise<WarDeclaration[]> {
	const rows = await db
		.prepare('SELECT attacker_id, target_country, declared_at FROM war_declarations WHERE attacker_id = ? ORDER BY declared_at DESC')
		.bind(attackerId)
		.all<{ attacker_id: string; target_country: string; declared_at: number }>();
	return (rows.results || []).map((row) => toDeclaration(row, now));
}
