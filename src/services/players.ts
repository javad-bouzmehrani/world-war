import { hashToken, newPlayerToken } from '../auth';
import { STARTING_MONEY } from '../config';
import { findCountry, findPlayer, listInventory, type CountryRow, type PlayerRow, type ReferralRow } from '../db';
import { conflict, notFound } from '../http/errors';
import { accrueIncome, persistRegeneration } from './economy';

export interface JoinInput {
	name: string;
	referralCode: string;
}

export interface JoinResult {
	player: PlayerRow;
	token: string;
	country: CountryRow;
}

/**
 * Joining is one step: name plus a referral code the admin handed out. The code
 * decides which country the player starts with, and it can only be used once.
 */
export async function joinGame(db: D1Database, input: JoinInput, now: number): Promise<JoinResult> {
	const code = input.referralCode.trim().toUpperCase();
	const referral = await db.prepare('SELECT * FROM referral_codes WHERE code = ?').bind(code).first<ReferralRow>();
	if (!referral) throw notFound('Referral code not found');
	if (referral.used_by) throw conflict('This referral code has already been used');

	const country = await findCountry(db, referral.country_id);
	if (!country) throw notFound('This referral code points to a missing country');
	if (country.owner_id) throw conflict('The country of this referral code is already taken');

	const playerId = crypto.randomUUID();
	const token = newPlayerToken();

	await db
		.prepare(
			`INSERT INTO players (id, name, token_hash, money, referral_code, created_at, last_income_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(playerId, input.name, await hashToken(token), STARTING_MONEY, code, now, now)
		.run();

	// Claiming the code is a conditional update, so two people cannot share one code.
	const claim = await db
		.prepare('UPDATE referral_codes SET used_by = ?, used_at = ? WHERE code = ? AND used_by IS NULL')
		.bind(playerId, now, code)
		.run();

	if (claim.meta.changes === 0) {
		await db.prepare('DELETE FROM players WHERE id = ?').bind(playerId).run();
		throw conflict('This referral code has just been used by someone else');
	}

	await db.prepare('UPDATE countries SET owner_id = ?, integrity_at = ? WHERE id = ?').bind(playerId, now, country.id).run();

	const player = await findPlayer(db, playerId);
	if (!player) throw conflict('Could not create the player, try again');

	return { player, token, country: { ...country, owner_id: playerId } };
}

export interface CountryView {
	id: string;
	name: string;
	nameFa: string;
	flag: string;
	integrity: number;
	maxIntegrity: number;
}

export interface PlayerView {
	id: string;
	name: string;
	money: number;
	incomePerDay: number;
	moneyEarned: number;
	attacksWon: number;
	attacksLost: number;
	createdAt: number;
	countries: CountryView[];
	inventory: { itemId: string; quantity: number }[];
}

export function toCountryView(country: CountryRow): CountryView {
	return {
		id: country.id,
		name: country.name,
		nameFa: country.name_fa,
		flag: country.flag,
		integrity: country.integrity,
		maxIntegrity: country.max_integrity,
	};
}

export async function buildPlayerView(db: D1Database, player: PlayerRow, now: number): Promise<PlayerView> {
	const accrued = await accrueIncome(db, player, now);

	const { results } = await db
		.prepare('SELECT * FROM countries WHERE owner_id = ? ORDER BY name')
		.bind(player.id)
		.all<CountryRow>();
	const countries = await persistRegeneration(db, results, now);
	const inventory = await listInventory(db, player.id);

	return {
		id: accrued.player.id,
		name: accrued.player.name,
		money: accrued.player.money,
		incomePerDay: accrued.incomePerDay,
		moneyEarned: accrued.earned,
		attacksWon: accrued.player.attacks_won,
		attacksLost: accrued.player.attacks_lost,
		createdAt: accrued.player.created_at,
		countries: countries.map(toCountryView),
		inventory,
	};
}

export interface LeaderboardEntry {
	id: string;
	name: string;
	money: number;
	countries: number;
	attacksWon: number;
}

export async function leaderboard(db: D1Database, limit: number): Promise<LeaderboardEntry[]> {
	const { results } = await db
		.prepare(
			`SELECT p.id, p.name, p.money, p.attacks_won,
			        (SELECT COUNT(*) FROM countries c WHERE c.owner_id = p.id) AS countries
			 FROM players p
			 ORDER BY p.money DESC, p.attacks_won DESC
			 LIMIT ?`,
		)
		.bind(limit)
		.all<{ id: string; name: string; money: number; attacks_won: number; countries: number }>();

	return results.map((row) => ({
		id: row.id,
		name: row.name,
		money: row.money,
		countries: row.countries,
		attacksWon: row.attacks_won,
	}));
}
