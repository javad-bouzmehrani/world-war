/**
 * The country's war diary. Nothing is written here: the log is read back from
 * what the war already records — every landing salvo in `battles`, every
 * invasion in `invasions` — and told from the point of view of one player, so
 * a strike at their coast and a strike they ordered both read as sentences.
 */

import type { PlayerRow } from '../db';

export interface LogTarget {
	nameFa: string;
	destroyed: boolean;
}

export interface LogEntry {
	id: string;
	at: number;
	kind: 'missile' | 'ground';
	side: 'incoming' | 'outgoing';
	otherId: string;
	other: string;
	/** Missiles launched at the target, or troops sent in a ground attack. */
	fired: number;
	intercepted: number;
	hits: number;
	damage: number;
	targets: LogTarget[];
	captured: boolean;
	civilianLosses: number;
	troops: number;
	won: boolean;
	province: string;
}

interface BattleRow {
	id: string;
	attacker_id: string;
	country_id: string;
	created_at: number;
	missiles_json: string | null;
	intercepted: number | null;
	damage: number | null;
	captured: number | null;
	civilian_losses: number | null;
	targets_json: string | null;
	target_fa: string;
	attacker_fa: string | null;
	attacker_country: string | null;
}

interface InvasionRow {
	id: string;
	attacker_id: string;
	country_id: string;
	created_at: number;
	troops: number;
	tanks: number;
	tanks_lost: number;
	won: number;
	attacker_losses: number;
	defender_losses: number;
	civilian_losses: number;
	captured: number;
	target_fa: string;
	attacker_fa: string | null;
	attacker_country: string | null;
	province_fa: string | null;
}

/** How many airframes a salvo carried, summed over its rows. */
function salvoSize(raw: string | null): number {
	if (!raw) return 0;
	try {
		const launches = JSON.parse(raw) as { quantity?: number }[];
		if (!Array.isArray(launches)) return 0;
		let total = 0;
		for (const launch of launches) {
			const quantity = Number(launch?.quantity);
			if (Number.isFinite(quantity) && quantity > 0) total += quantity;
		}
		return total;
	} catch {
		return 0;
	}
}

function targetsOf(raw: string | null): LogTarget[] {
	if (!raw) return [];
	try {
		const hits = JSON.parse(raw) as { nameFa?: string; destroyed?: boolean }[];
		if (!Array.isArray(hits)) return [];
		return hits
			.filter((hit) => typeof hit?.nameFa === 'string' && hit.nameFa.length > 0)
			.map((hit) => ({ nameFa: hit.nameFa as string, destroyed: !!hit.destroyed }));
	} catch {
		return [];
	}
}

/**
 * The latest entries of one player's war diary, newest first. A player sees the
 * salvoes that reached their own countries and the ones they ordered, not the
 * rest of the world's war.
 */
export async function warLog(db: D1Database, player: PlayerRow, limit = 40): Promise<LogEntry[]> {
	const battles = await db
		.prepare(
			`SELECT b.id, b.attacker_id, b.country_id, b.created_at, b.missiles_json, b.intercepted,
			        b.damage, b.captured, b.civilian_losses, b.targets_json,
			        c.name_fa AS target_fa,
			        COALESCE(ac.name_fa, '') AS attacker_fa, COALESCE(ac.id, '') AS attacker_country
			   FROM battles b
			   JOIN countries c ON c.id = b.country_id
			   LEFT JOIN players p ON p.id = b.attacker_id
			   LEFT JOIN countries ac ON ac.id = p.capital_country_id
			  WHERE b.attacker_id = ?1 OR b.country_id IN (SELECT id FROM countries WHERE owner_id = ?1)
			  ORDER BY b.created_at DESC
			  LIMIT ?2`,
		)
		.bind(player.id, limit)
		.all<BattleRow>();

	const invasions = await db
		.prepare(
			`SELECT i.id, i.attacker_id, i.country_id, i.created_at, i.troops, i.tanks, i.tanks_lost,
			        i.won, i.attacker_losses, i.defender_losses, i.civilian_losses, i.captured,
			        c.name_fa AS target_fa,
			        COALESCE(ac.name_fa, '') AS attacker_fa, COALESCE(ac.id, '') AS attacker_country,
			        pv.name_fa AS province_fa
			   FROM invasions i
			   JOIN countries c ON c.id = i.country_id
			   LEFT JOIN players p ON p.id = i.attacker_id
			   LEFT JOIN countries ac ON ac.id = p.capital_country_id
			   LEFT JOIN country_provinces pv ON pv.country_id = i.country_id AND pv.id = i.province_id
			  WHERE i.attacker_id = ?1 OR i.country_id IN (SELECT id FROM countries WHERE owner_id = ?1)
			  ORDER BY i.created_at DESC
			  LIMIT ?2`,
		)
		.bind(player.id, limit)
		.all<InvasionRow>();

	const unknown = 'کشور نامعلوم';
	const entries: LogEntry[] = [];

	for (const row of battles.results ?? []) {
		const outgoing = row.attacker_id === player.id;
		const fired = salvoSize(row.missiles_json);
		const intercepted = Math.max(0, Math.min(fired, row.intercepted ?? 0));
		entries.push({
			id: row.id,
			at: row.created_at,
			kind: 'missile',
			side: outgoing ? 'outgoing' : 'incoming',
			otherId: outgoing ? row.country_id : row.attacker_country ?? '',
			other: outgoing ? row.target_fa : row.attacker_fa || unknown,
			fired,
			intercepted,
			hits: Math.max(0, fired - intercepted),
			damage: Math.max(0, row.damage ?? 0),
			targets: outgoing ? [] : targetsOf(row.targets_json),
			captured: !!row.captured,
			civilianLosses: Math.max(0, row.civilian_losses ?? 0),
			troops: 0,
			won: false,
			province: '',
		});
	}

	for (const row of invasions.results ?? []) {
		const outgoing = row.attacker_id === player.id;
		entries.push({
			id: row.id,
			at: row.created_at,
			kind: 'ground',
			side: outgoing ? 'outgoing' : 'incoming',
			otherId: outgoing ? row.country_id : row.attacker_country ?? '',
			other: outgoing ? row.target_fa : row.attacker_fa || unknown,
			fired: 0,
			intercepted: 0,
			hits: 0,
			damage: row.attacker_losses + row.defender_losses,
			targets: [],
			captured: !!row.captured,
			civilianLosses: Math.max(0, row.civilian_losses ?? 0),
			troops: row.troops,
			won: !!row.won,
			province: row.province_fa ?? '',
		});
	}

	entries.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
	return entries.slice(0, limit);
}
