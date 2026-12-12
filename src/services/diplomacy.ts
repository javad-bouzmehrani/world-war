/**
 * Diplomacy: the trust between two countries, the treaties they have signed,
 * the sanctions squeezing them, the resolutions of the Security Council and the
 * spy networks listening under the table.
 *
 * A player speaks for every country they own, but their capital country carries
 * the relationship: one player, one seat in the world.
 */

import {
	COUNCIL_SIZE,
	COUNCIL_VETO_PLAYERS,
	INTEL_LEVELS,
	INTEL_MAX_LEVEL,
	PEACE_STANDING_REWARD,
	RESOLUTION_PASS_SHARE,
	RESOLUTION_VOTING_SECONDS,
	SANCTION_COST_PER_LEVEL,
	SANCTION_DAYS,
	SANCTION_HAPPINESS_PER_LEVEL,
	SANCTION_INCOME_PCT_PER_LEVEL,
	SANCTION_SEVERITY_MAX,
	SANCTION_TAX_PCT_PER_LEVEL,
	TRUST_ALLY_THRESHOLD,
	TRUST_DRIFT_PER_DAY,
	TRUST_HOSTILE_THRESHOLD,
	TRUST_MAX,
	TRUST_MIN,
	TRUST_START,
	TREATY_KINDS,
	TREATY_PROPOSAL_FEE,
	TREATY_TERMS,
	type TreatyKind,
} from '../config';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import type { PlayerRow } from '../db';

export type ResolutionKind = 'sanction' | 'ceasefire' | 'condemn' | 'aid' | 'expel';

export interface RelationRow {
	observer_id: string;
	subject_id: string;
	trust: number;
	treaty: string | null;
	at_war: number;
	updated_at: number;
}

export interface TreatyRow {
	id: string;
	kind: TreatyKind;
	a_id: string;
	b_id: string;
	status: 'active' | 'broken';
	signed_at: number;
	broken_at: number | null;
	broken_by: string | null;
}

export interface SanctionRow {
	id: string;
	country_id: string;
	imposed_by: string;
	severity: number;
	reason: string;
	status: 'active' | 'lifted';
	created_at: number;
	lifted_at: number | null;
}

export interface ResolutionRow {
	id: string;
	kind: ResolutionKind;
	country_id: string | null;
	title_fa: string;
	body_fa: string;
	proposed_by: string;
	status: 'voting' | 'passed' | 'vetoed' | 'failed' | 'expired';
	votes_for: number;
	votes_against: number;
	vetoes: number;
	created_at: number;
	decided_at: number | null;
}

export interface EspionageRow {
	operator_id: string;
	target_id: string;
	intel_level: number;
	daily_cost: number;
	last_report_fa: string | null;
	established_at: number;
	updated_at: number;
}

export function clampTrust(value: number): number {
	return Math.min(TRUST_MAX, Math.max(TRUST_MIN, value));
}

/** Countries a player holds; the capital is their voice in the world. */
export async function playerCountryIds(db: D1Database, player: PlayerRow): Promise<string[]> {
	const { results } = await db
		.prepare('SELECT id FROM countries WHERE owner_id = ? ORDER BY (id = ?) DESC, id')
		.bind(player.id, player.capital_country_id ?? '')
		.all<{ id: string }>();
	return results.map((row) => row.id);
}

async function ownedCountry(db: D1Database, player: PlayerRow, countryId: string): Promise<void> {
	const row = await db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(countryId).first<{ owner_id: string | null }>();
	if (!row) throw notFound('Country not found');
	if (row.owner_id !== player.id) throw forbiddenCountry(countryId);
}

function forbiddenCountry(countryId: string): Error {
	return badRequest(`You do not speak for ${countryId}`, { field: 'countryId', countryId });
}

/** The live relation between two countries, created calm if it has never mattered. */
export async function relationOf(db: D1Database, observerId: string, subjectId: string, now: number): Promise<RelationRow> {
	if (observerId === subjectId) throw badRequest('A country does not have relations with itself');
	const row = await db
		.prepare('SELECT * FROM diplomacy_relations WHERE observer_id = ? AND subject_id = ?')
		.bind(observerId, subjectId)
		.first<RelationRow>();
	if (row) return row;

	await db
		.prepare(
			`INSERT OR IGNORE INTO diplomacy_relations (observer_id, subject_id, trust, at_war, updated_at)
			 VALUES (?, ?, ?, 0, ?)`,
		)
		.bind(observerId, subjectId, TRUST_START, now)
		.run();
	const created = await db
		.prepare('SELECT * FROM diplomacy_relations WHERE observer_id = ? AND subject_id = ?')
		.bind(observerId, subjectId)
		.first<RelationRow>();
	if (!created) throw new Error(`Could not open relations between ${observerId} and ${subjectId}`);
	return created;
}

/** Trust moves both seats at once: the pair shares one number. */
export async function setTrust(db: D1Database, aId: string, bId: string, trust: number, now: number): Promise<void> {
	const clamped = clampTrust(trust);
	await db
		.prepare('UPDATE diplomacy_relations SET trust = ?, updated_at = ? WHERE observer_id = ? AND subject_id = ?')
		.bind(clamped, now, aId, bId)
		.run();
	await db
		.prepare('UPDATE diplomacy_relations SET trust = ?, updated_at = ? WHERE observer_id = ? AND subject_id = ?')
		.bind(clamped, now, bId, aId)
		.run();
}

/**
 * Trust drifts back toward its starting value, and treaties that are no longer
 * paid for lapse: called from the economy heartbeat with the countries of one player.
 */
export async function tickDiplomacy(db: D1Database, countryIds: string[], now: number): Promise<void> {
	if (countryIds.length === 0) return;
	const days = 1;
	for (const countryId of countryIds) {
		const { results: rows } = await db
			.prepare('SELECT * FROM diplomacy_relations WHERE observer_id = ? AND trust != ?')
			.bind(countryId, TRUST_START)
			.all<RelationRow>();
		for (const row of rows) {
			const gap = TRUST_START - row.trust;
			const drift = Math.sign(gap) * Math.min(Math.abs(gap), TRUST_DRIFT_PER_DAY * days);
			if (drift !== 0) {
				await db
					.prepare('UPDATE diplomacy_relations SET trust = trust + ?, updated_at = ? WHERE observer_id = ? AND subject_id = ?')
					.bind(drift, now, row.observer_id, row.subject_id)
					.run();
			}
		}

		// An unpaid treaty is a broken promise, and breaking one costs trust.
		const { results: treaties } = await db
			.prepare(
				`SELECT t.*, p.money FROM diplomacy_treaties t
				 JOIN players p ON p.id = (SELECT owner_id FROM countries WHERE id = ?)
				 WHERE t.status = 'active' AND (t.a_id = ? OR t.b_id = ?)`,
			)
			.bind(countryId, countryId, countryId)
			.all<TreatyRow & { money: number }>();
		for (const treaty of treaties) {
			if ((treaty.money ?? 0) < TREATY_TERMS[treaty.kind].dailyCost) {
				await db.prepare("UPDATE diplomacy_treaties SET status = 'broken', broken_at = ? WHERE id = ?").bind(now, treaty.id).run();
				await setTrust(db, treaty.a_id, treaty.b_id, -30, now);
			}
		}
	}
}

export interface SanctionEffects {
	incomePct: number;
	taxPct: number;
	happiness: number;
}

/** What the sanctions active on one country do to its economy right now. */
export async function sanctionEffectsFor(db: D1Database, countryId: string): Promise<SanctionEffects> {
	const row = await db
		.prepare("SELECT COALESCE(SUM(severity), 0) AS severity FROM diplomacy_sanctions WHERE country_id = ? AND status = 'active'")
		.bind(countryId)
		.first<{ severity: number }>();
	const severity = Math.min(row?.severity ?? 0, SANCTION_SEVERITY_MAX * 2);
	return {
		incomePct: SANCTION_INCOME_PCT_PER_LEVEL * severity,
		taxPct: SANCTION_TAX_PCT_PER_LEVEL * severity,
		happiness: SANCTION_HAPPINESS_PER_LEVEL * severity,
	};
}

export async function imposeSanction(
	db: D1Database,
	player: PlayerRow,
	input: { targetId: string; severity: number; reason: string; now: number },
): Promise<SanctionRow> {
	if (input.severity < 1 || input.severity > SANCTION_SEVERITY_MAX) {
		throw badRequest(`Severity must be 1..${SANCTION_SEVERITY_MAX}`, { field: 'severity' });
	}
	const ownIds = await playerCountryIds(db, player);
	if (ownIds.length === 0) throw badRequest('You hold no country', { field: 'countryId' });
	if (ownIds.includes(input.targetId)) throw badRequest('You cannot sanction yourself');

	const cost = SANCTION_COST_PER_LEVEL * input.severity;
	if (player.money < cost) throw insufficientFunds(`This sanction costs $${cost.toLocaleString('en-US')} and you have $${player.money.toLocaleString('en-US')}`);

	const target = await db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(input.targetId).first<{ owner_id: string | null }>();
	if (!target) throw notFound('Country not found');

	const id = `san_${input.now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
	await db
		.prepare(
			`INSERT INTO diplomacy_sanctions (id, country_id, imposed_by, severity, reason, status, created_at)
			 VALUES (?, ?, ?, ?, ?, 'active', ?)`,
		)
		.bind(id, input.targetId, ownIds[0], input.severity, input.reason, input.now)
		.run();
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(cost, player.id).run();

	// Sanctioning someone costs you their trust.
	await setTrust(db, ownIds[0], input.targetId, -40, input.now);

	const row = await db.prepare('SELECT * FROM diplomacy_sanctions WHERE id = ?').bind(id).first<SanctionRow>();
	if (!row) throw new Error('Sanction vanished');
	return row;
}

export async function liftSanction(db: D1Database, player: PlayerRow, sanctionId: string, now: number): Promise<SanctionRow> {
	const row = await db.prepare('SELECT * FROM diplomacy_sanctions WHERE id = ?').bind(sanctionId).first<SanctionRow>();
	if (!row) throw notFound('Sanction not found');
	const ownIds = await playerCountryIds(db, player);
	if (row.imposed_by !== ownIds[0]) {
		throw badRequest('Only the country that imposed a sanction can lift it', { field: 'id' });
	}
	await db
		.prepare("UPDATE diplomacy_sanctions SET status = 'lifted', lifted_at = ? WHERE id = ?")
		.bind(now, sanctionId)
		.run();
	return { ...row, status: 'lifted', lifted_at: now };
}

export async function listSanctions(db: D1Database, countryId?: string): Promise<SanctionRow[]> {
	const { results } = countryId
		? await db
			.prepare('SELECT * FROM diplomacy_sanctions WHERE country_id = ? AND status = ? ORDER BY created_at DESC')
			.bind(countryId, 'active')
			.all<SanctionRow>()
		: await db.prepare('SELECT * FROM diplomacy_sanctions WHERE status = ? ORDER BY created_at DESC').bind('active').all<SanctionRow>();
	return results;
}

// ---------------------------------------------------------------------------
// Treaties
// ---------------------------------------------------------------------------

export async function proposeTreaty(
	db: D1Database,
	player: PlayerRow,
	input: { kind: TreatyKind; targetId: string; now: number },
): Promise<TreatyRow> {
	if (!TREATY_KINDS.includes(input.kind)) throw badRequest('Unknown treaty kind', { field: 'kind' });
	const ownIds = await playerCountryIds(db, player);
	if (ownIds.length === 0) throw badRequest('You hold no country', { field: 'countryId' });
	const mine = ownIds[0];
	if (input.targetId === mine) throw badRequest('A country does not sign treaties with itself');

	const target = await db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(input.targetId).first<{ owner_id: string | null }>();
	if (!target) throw notFound('Country not found');
	if (target.owner_id === player.id) throw badRequest('You already own that country');

	const me = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	if ((me?.money ?? 0) < TREATY_PROPOSAL_FEE) throw insufficientFunds(`Proposing a treaty costs $${TREATY_PROPOSAL_FEE.toLocaleString('en-US')}`);

	// A defense pact with a hostile country is not signed, it is hoped for.
	const relation = await relationOf(db, mine, input.targetId, input.now);
	if (relation.trust < TREATY_TERMS[input.kind].minTrust) {
		throw conflict(`Trust of ${relation.trust} is too low for a ${input.kind} (needs ${TREATY_TERMS[input.kind].minTrust})`);
	}

	const id = `treaty_${input.now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
	await db
		.prepare("INSERT INTO diplomacy_treaties (id, kind, a_id, b_id, status, signed_at) VALUES (?, ?, ?, ?, 'active', ?)")
		.bind(id, input.kind, mine, input.targetId, input.now)
		.run();
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(TREATY_PROPOSAL_FEE, player.id).run();
	await setTrust(db, mine, input.targetId, clampTrust(relation.trust + TREATY_TERMS[input.kind].trustGain), input.now);

	const row = await db.prepare('SELECT * FROM diplomacy_treaties WHERE id = ?').bind(id).first<TreatyRow>();
	if (!row) throw new Error('Treaty vanished');
	return row;
}

/** Active treaties covering a country, either side of the table. */
export async function treatiesOf(db: D1Database, countryId: string): Promise<TreatyRow[]> {
	const { results } = await db
		.prepare("SELECT * FROM diplomacy_treaties WHERE status = 'active' AND (a_id = ? OR b_id = ?) ORDER BY signed_at DESC")
		.bind(countryId, countryId)
		.all<TreatyRow>();
	return results;
}

export async function breakTreaty(db: D1Database, player: PlayerRow, treatyId: string, now: number): Promise<TreatyRow> {
	const row = await db.prepare('SELECT * FROM diplomacy_treaties WHERE id = ?').bind(treatyId).first<TreatyRow>();
	if (!row) throw notFound('Treaty not found');
	if (row.status !== 'active') throw conflict('This treaty is already broken');
	const ownIds = await playerCountryIds(db, player);
	if (!ownIds.includes(row.a_id) && !ownIds.includes(row.b_id)) {
		throw badRequest('You are not a party to this treaty', { field: 'id' });
	}

	await db
		.prepare("UPDATE diplomacy_treaties SET status = 'broken', broken_at = ?, broken_by = ? WHERE id = ?")
		.bind(now, ownIds[0], treatyId)
		.run();
	// Breaking your word costs the partner's trust and the world's respect.
	await setTrust(db, row.a_id, row.b_id, -50, now);
	await changeWorldStanding(db, player.id, -15, now);
	return { ...row, status: 'broken', broken_at: now, broken_by: ownIds[0] };
}

// ---------------------------------------------------------------------------
// Resolutions and the Security Council
// ---------------------------------------------------------------------------

const VETO_POWER: ResolutionKind[] = ['sanction', 'expel'];

/**
 * A resolution passes with 60% of the Council; a single veto kills a sanction
 * or an expulsion, as in the real Council.
 */
export async function voteResolution(
	db: D1Database,
	player: PlayerRow,
	resolutionId: string,
	vote: 'for' | 'against' | 'abstain' | 'veto',
	now: number,
): Promise<ResolutionRow> {
	const resolution = await db.prepare('SELECT * FROM diplomacy_resolutions WHERE id = ?').bind(resolutionId).first<ResolutionRow>();
	if (!resolution) throw notFound('Resolution not found');
	if (resolution.status !== 'voting') throw conflict('This resolution is no longer open');
	if (now - resolution.created_at > RESOLUTION_VOTING_SECONDS) {
		await db.prepare("UPDATE diplomacy_resolutions SET status = 'expired', decided_at = ? WHERE id = ?").bind(now, resolutionId).run();
		throw conflict('The voting window has closed');
	}

	const ownIds = await playerCountryIds(db, player);
	if (ownIds.length === 0) throw badRequest('You hold no country, so you have no vote', { field: 'vote' });

	// One vote per seat: the first country a player ever held casts it.
	await db
		.prepare(
			`INSERT INTO diplomacy_votes (resolution_id, player_id, vote, voted_at)
			 VALUES (?, ?, ?, ?)
			 ON CONFLICT (resolution_id, player_id) DO NOTHING`,
		)
		.bind(resolutionId, player.id, vote, now)
		.run();

	const inc = vote === 'for' ? 'votes_for' : vote === 'against' ? 'votes_against' : vote === 'veto' ? 'vetoes' : null;
	if (inc) {
		await db
			.prepare(`UPDATE diplomacy_resolutions SET ${inc} = ${inc} + 1 WHERE id = ?`)
			.bind(resolutionId)
			.run();
	}

	return decideResolution(db, resolutionId, now);
}

async function decideResolution(db: D1Database, resolutionId: string, now: number): Promise<ResolutionRow> {
	const row = await db.prepare('SELECT * FROM diplomacy_resolutions WHERE id = ?').bind(resolutionId).first<ResolutionRow>();
	if (!row || row.status !== 'voting') return row as ResolutionRow;

	const cast = await db
		.prepare('SELECT COUNT(*) AS n FROM diplomacy_votes WHERE resolution_id = ?')
		.bind(resolutionId)
		.first<{ n: number }>();
	const vetoes = await db
		.prepare("SELECT COUNT(*) AS n FROM diplomacy_votes WHERE resolution_id = ? AND vote = 'veto'")
		.bind(resolutionId)
		.first<{ n: number }>();

	if ((vetoes?.n ?? 0) > 0 && VETO_POWER.includes(row.kind)) {
		await db.prepare("UPDATE diplomacy_resolutions SET status = 'vetoed', decided_at = ? WHERE id = ?").bind(now, resolutionId).run();
	} else if ((cast?.n ?? 0) >= COUNCIL_SIZE) {
		const inFavor = await db
			.prepare("SELECT COUNT(*) AS n FROM diplomacy_votes WHERE resolution_id = ? AND vote = 'for'")
			.bind(resolutionId)
			.first<{ n: number }>();
		const passed = (inFavor?.n ?? 0) / COUNCIL_SIZE >= RESOLUTION_PASS_SHARE;
		await db
			.prepare('UPDATE diplomacy_resolutions SET status = ?, decided_at = ? WHERE id = ?')
			.bind(passed ? 'passed' : 'failed', now, resolutionId)
			.run();
		if (passed) await applyResolution(db, row, now);
	}

	return (await db.prepare('SELECT * FROM diplomacy_resolutions WHERE id = ?').bind(resolutionId).first<ResolutionRow>())!;
}

async function applyResolution(db: D1Database, resolution: ResolutionRow, now: number): Promise<void> {
	const ownerOf = async (countryId: string): Promise<string | null> =>
		db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(countryId).first<{ owner_id: string | null }>().then((r) => r?.owner_id ?? null);

	if (resolution.kind === 'sanction' && resolution.country_id) {
		await db
			.prepare(
				`INSERT OR IGNORE INTO diplomacy_sanctions (id, country_id, imposed_by, severity, reason, status, created_at)
				 VALUES (?, ?, 'security-council', 3, ?, 'active', ?)`,
			)
			.bind(`san_${resolution.id}`, resolution.country_id, resolution.title_fa, now)
			.run();
	}
	// A ceasefire ends every war the named country is part of.
	if (resolution.kind === 'ceasefire' && resolution.country_id) {
		await db
			.prepare('UPDATE countries SET war_with = NULL WHERE id = ? OR war_with = ?')
			.bind(resolution.country_id, resolution.country_id)
			.run();
		await db
			.prepare('UPDATE diplomacy_relations SET at_war = 0 WHERE subject_id = ? OR observer_id = ?')
			.bind(resolution.country_id, resolution.country_id)
			.run();
	}
	if (resolution.kind === 'condemn' && resolution.country_id) {
		const owner = await ownerOf(resolution.country_id);
		if (owner) await db.prepare('UPDATE players SET world_standing = MAX(0, world_standing - 10) WHERE id = ?').bind(owner).run();
	}
	if (resolution.kind === 'aid' && resolution.country_id) {
		const owner = await ownerOf(resolution.country_id);
		if (owner) await db.prepare('UPDATE players SET money = money + 100000000 WHERE id = ?').bind(owner).run();
	}
	// An expulsion makes the player an outcast: zero standing.
	if (resolution.kind === 'expel' && resolution.country_id) {
		const owner = await ownerOf(resolution.country_id);
		if (owner) await db.prepare('UPDATE players SET world_standing = 0 WHERE id = ?').bind(owner).run();
	}
}

export async function proposeResolution(
	db: D1Database,
	player: PlayerRow,
	input: { kind: ResolutionKind; countryId?: string; titleFa: string; bodyFa: string; now: number },
): Promise<ResolutionRow> {
	const ownIds = await playerCountryIds(db, player);
	if (ownIds.length === 0) throw badRequest('You hold no country', { field: 'countryId' });
	const me = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	if ((me?.money ?? 0) < TREATY_PROPOSAL_FEE) throw insufficientFunds(`Proposing a resolution costs $${TREATY_PROPOSAL_FEE.toLocaleString('en-US')}`);

	const id = `res_${input.now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
	await db
		.prepare(
			`INSERT INTO diplomacy_resolutions (id, kind, country_id, title_fa, body_fa, proposed_by, status, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, 'voting', ?)`,
		)
		.bind(id, input.kind, input.countryId ?? null, input.titleFa, input.bodyFa, ownIds[0], input.now)
		.run();
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(TREATY_PROPOSAL_FEE, player.id).run();
	return (await db.prepare('SELECT * FROM diplomacy_resolutions WHERE id = ?').bind(id).first<ResolutionRow>())!;
}

export async function listResolutions(db: D1Database, open: boolean): Promise<ResolutionRow[]> {
	const { results } = open
		? await db.prepare("SELECT * FROM diplomacy_resolutions WHERE status = 'voting' ORDER BY created_at DESC").all<ResolutionRow>()
		: await db.prepare('SELECT * FROM diplomacy_resolutions ORDER BY created_at DESC LIMIT 50').all<ResolutionRow>();
	return results;
}

export async function changeWorldStanding(db: D1Database, playerId: string, delta: number, now: number): Promise<number> {
	await db
		.prepare('UPDATE players SET world_standing = MAX(0, MIN(100, world_standing + ?)), standing_at = ? WHERE id = ?')
		.bind(delta, now, playerId)
		.run();
	const row = await db.prepare('SELECT world_standing FROM players WHERE id = ?').bind(playerId).first<{ world_standing: number }>();
	return row?.world_standing ?? 50;
}

// ---------------------------------------------------------------------------
// Espionage
// ---------------------------------------------------------------------------

export async function establishNetwork(
	db: D1Database,
	player: PlayerRow,
	input: { targetId: string; level: number; now: number },
): Promise<EspionageRow> {
	if (input.level < 1 || input.level > INTEL_MAX_LEVEL) throw badRequest(`Level must be 1..${INTEL_MAX_LEVEL}`, { field: 'level' });
	const tier = INTEL_LEVELS[input.level - 1];
	if (player.money < tier.setupCost) throw insufficientFunds(`A level-${input.level} network costs $${tier.setupCost.toLocaleString('en-US')} to set up`);

	const target = await db.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(input.targetId).first<{ owner_id: string | null }>();
	if (!target) throw notFound('Country not found');
	const ownIds = await playerCountryIds(db, player);
	if (ownIds.includes(input.targetId)) throw badRequest('You already live there', { field: 'targetId' });

	await db
		.prepare(
			`INSERT INTO espionage_networks (operator_id, target_id, intel_level, daily_cost, established_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?)
			 ON CONFLICT (operator_id, target_id)
			 DO UPDATE SET intel_level = MAX(intel_level, excluded.intel_level), daily_cost = excluded.daily_cost, updated_at = excluded.updated_at`,
		)
		.bind(player.id, input.targetId, input.level, tier.dailyCost, input.now, input.now)
		.run();
	await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(tier.setupCost, player.id).run();

	const row = await db
		.prepare('SELECT * FROM espionage_networks WHERE operator_id = ? AND target_id = ?')
		.bind(player.id, input.targetId)
		.first<EspionageRow>();
	if (!row) throw new Error('Network vanished');
	return row;
}

/** What each level of network hears. */
const REPORTS: Record<number, string> = {
	1: 'پادگان‌ها و شمار تانک‌های هدف دیده شد.',
	2: 'ترکیب موشک‌ها و پدافند هدف معلوم شد؛ آمار کامل زرادخانه به دست آمد.',
	3: 'شنود گفت‌وگوها: قصد و نقشه بعدی هدف لو رفت.',
};

/** The daily bill for the networks and their freshest reports. */
export async function runNetworks(db: D1Database, player: PlayerRow, now: number): Promise<EspionageRow[]> {
	const { results: networks } = await db
		.prepare('SELECT * FROM espionage_networks WHERE operator_id = ?')
		.bind(player.id)
		.all<EspionageRow>();
	let bill = 0;
	const reported: EspionageRow[] = [];
	for (const network of networks) {
		if (network.intel_level === 0) continue;
		bill += network.daily_cost;
		await db
			.prepare('UPDATE espionage_networks SET last_report_fa = ?, updated_at = ? WHERE operator_id = ? AND target_id = ?')
			.bind(REPORTS[network.intel_level], now, player.id, network.target_id)
			.run();
		reported.push({ ...network, last_report_fa: REPORTS[network.intel_level] });
	}
	if (bill > 0) {
		await db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(bill, player.id).run();
	}
	return reported;
}

export async function networksOf(db: D1Database, player: PlayerRow): Promise<EspionageRow[]> {
	const { results } = await db
		.prepare('SELECT * FROM espionage_networks WHERE operator_id = ? ORDER BY updated_at DESC')
		.bind(player.id)
		.all<EspionageRow>();
	return results;
}

/** War footing between two countries, set on a declaration or a first strike. */
export async function setAtWar(db: D1Database, aId: string, bId: string, war: boolean, now: number): Promise<void> {
	for (const [observer, subject] of [
		[aId, bId],
		[bId, aId],
	]) {
		await db
			.prepare('UPDATE diplomacy_relations SET at_war = ?, updated_at = ? WHERE observer_id = ? AND subject_id = ?')
			.bind(war ? 1 : 0, now, observer, subject)
			.run();
	}
}

export async function warWith(db: D1Database, countryId: string): Promise<string | null> {
	const row = await db.prepare('SELECT war_with FROM countries WHERE id = ?').bind(countryId).first<{ war_with: string | null }>();
	return row?.war_with ?? null;
}

export { PEACE_STANDING_REWARD, TRUST_ALLY_THRESHOLD, TRUST_HOSTILE_THRESHOLD };
