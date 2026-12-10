import { hashToken, newPlayerToken } from '../auth';
import { STARTING_MONEY } from '../config';
import { findCountry, findPlayer, listInventory, type CountryRow, type PlayerRow, type ReferralRow } from '../db';
import { conflict, notFound, unauthorized } from '../http/errors';
import type { Effects } from './country-effects';
import { applyPct } from './country-effects';
import { accrueIncome, persistRegeneration, type ConsumptionLine } from './economy';
import { listProfiles, profileOfCountry, type CountryProfile } from './profiles';
import type { SiteServices } from './infrastructure';
import { tributesOf } from './statecraft';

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
	const profile = await profileOfCountry(db, country.id);
	const startMoney = applyPct(STARTING_MONEY, profile?.effects.startMoneyPct ?? 0);

	await db
		.prepare(
			`INSERT INTO players (id, name, token_hash, money, referral_code, created_at, last_income_at, capital_country_id)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(playerId, input.name, await hashToken(token), startMoney, code, now, now, country.id)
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
	isCapital: boolean;
}

export interface CapitalView {
	id: string;
	name: string;
	nameFa: string;
	flag: string;
	areaKm2: number;
	population: number;
	climate: string;
	regime: string;
	gdpPerCapita: number;
	region: string;
	traits: CountryProfile['traits'];
	effects: Effects;
}

export interface PlayerView {
	id: string;
	name: string;
	money: number;
	incomePerDay: number;
	mineIncomePerDay: number;
	taxPerDay: number;
	/** What the country's own centres bring in every day, and how well they work. */
	siteIncomePerDay: number;
	services: SiteServices | null;
	/** What the shops sold to the people, good by good. */
	consumption: ConsumptionLine[];
	tributePerDay: number;
	taxRateCents: number;
	upkeepPerDay: number;
	interestPerDay: number;
	netPerDay: number;
	offlineCapSeconds: number;
	moneyEarned: number;
	debt: number;
	creditLimit: number;
	loanRateBpPerDay: number;
	inflationBp: number;
	attacksWon: number;
	attacksLost: number;
	createdAt: number;
	capitalCountryId: string | null;
	capital: CapitalView | null;
	/** The people of the capital: population, mood, what the war has cost them. */
	people: {		population: number;
		growthPerDay: number;
		happiness: number;
		happinessTarget: number;
		casualties: number;
		refugees: number;
		manpower: number;
	} | null;
	countries: CountryView[];
	inventory: { itemId: string; quantity: number }[];
	/** What the country's own ground sells abroad every day. */
	exportPerDay: number;
	/** The laws in force and what they do to the daily numbers. */
	laws: { active: string[]; taxPct: number; incomePct: number; manpowerPct: number; researchPct: number };
	/** Tribute this player pays or receives, and how long it still runs. */
	tributes: { payerId: string; receiverId: string; perDay: number; remainingDays: number }[];
	/** The warehouse: silos built, how many airframes they hold, and how many you own. */
	storage: { silos: number; capacity: number; missiles: number };
	/** The server's clock when this view was built: the client flies missiles by it. */
	now: number;
}

export function toCountryView(country: CountryRow, capitalId: string | null = null): CountryView {
	return {
		id: country.id,
		name: country.name,
		nameFa: country.name_fa,
		flag: country.flag,
		integrity: country.integrity,
		maxIntegrity: country.max_integrity,
		isCapital: country.id === capitalId,
	};
}

export async function buildPlayerView(db: D1Database, player: PlayerRow, now: number): Promise<PlayerView> {
	const accrued = await accrueIncome(db, player, now);

	const { results } = await db
		.prepare('SELECT * FROM countries WHERE owner_id = ? ORDER BY name')
		.bind(player.id)
		.all<CountryRow>();

	// Nobody commands an army without a country: such a player has lost the game.
	if (results.length === 0) {
		await eliminatePlayer(db, player.id);
		throw unauthorized('You no longer hold a country, so you are out of the game');
	}

	const profiles = await listProfiles(db);
	const countries = await persistRegeneration(db, results, now, (countryId) => profiles.get(countryId)?.effects.regenPct ?? 0);
	const inventory = await listInventory(db, player.id);

	const capitalId = accrued.player.capital_country_id ?? countries[0]?.id ?? null;
	const capitalRow = countries.find((country) => country.id === capitalId) ?? null;
	const capitalProfile = capitalId ? profiles.get(capitalId) : undefined;

	return {
		id: accrued.player.id,
		name: accrued.player.name,
		money: accrued.player.money,
		incomePerDay: accrued.incomePerDay,
		mineIncomePerDay: accrued.mineIncomePerDay,
		taxPerDay: accrued.taxPerDay,
		siteIncomePerDay: accrued.siteIncomePerDay,
		services: accrued.services,
		consumption: accrued.consumption,
		tributePerDay: accrued.tributePerDay,
		taxRateCents: accrued.player.tax_rate_cents,
		upkeepPerDay: accrued.upkeepPerDay,
		interestPerDay: accrued.interestPerDay,
		netPerDay: accrued.netPerDay,
		offlineCapSeconds: accrued.offlineCapSeconds,
		moneyEarned: accrued.earned,
		debt: accrued.debt,
		creditLimit: accrued.creditLimit,
		loanRateBpPerDay: accrued.loanRateBpPerDay,
		inflationBp: accrued.inflationBp,
		attacksWon: accrued.player.attacks_won,
		attacksLost: accrued.player.attacks_lost,
		createdAt: accrued.player.created_at,
		capitalCountryId: capitalId,
		capital:
			capitalRow && capitalProfile
				? {
						id: capitalRow.id,
						name: capitalRow.name,
						nameFa: capitalRow.name_fa,
						flag: capitalRow.flag,
						areaKm2: capitalProfile.areaKm2,
						population: accrued.people?.population ?? capitalProfile.population,
						climate: capitalProfile.climate,
						regime: capitalProfile.regime,
						gdpPerCapita: capitalProfile.gdpPerCapita,
						region: capitalProfile.region,
						traits: capitalProfile.traits,
						effects: capitalProfile.effects,
					}
				: null,
		people: accrued.people,
		countries: countries.map((country) => toCountryView(country, capitalId)),
		inventory,
		exportPerDay: accrued.exportPerDay,
		laws: {
			active: accrued.laws.active,
			taxPct: accrued.laws.taxPct,
			incomePct: accrued.laws.incomePct,
			manpowerPct: accrued.laws.manpowerPct,
			researchPct: accrued.laws.researchPct,
		},
		tributes: await tributesOf(db, accrued.player),
		storage: await storageOf(db, accrued.player.id),
		now,
	};
}

/**
 * The warehouse in one line: how many silos stand, how many airframes they can
 * hide, and how many missiles the player actually owns right now.
 */
async function storageOf(
	db: D1Database,
	playerId: string,
): Promise<{ silos: number; capacity: number; missiles: number }> {
	const silos = await db
		.prepare('SELECT COUNT(*) AS silos, COALESCE(SUM(capacity), 0) AS capacity FROM missile_silos WHERE player_id = ?')
		.bind(playerId)
		.first<{ silos: number; capacity: number }>();
	const missiles = await db
		.prepare("SELECT COALESCE(SUM(quantity), 0) AS n FROM inventory WHERE player_id = ? AND item_id LIKE 'missile%'")
		.bind(playerId)
		.first<{ n: number }>();
	return { silos: silos?.silos ?? 0, capacity: silos?.capacity ?? 0, missiles: missiles?.n ?? 0 };
}

/**
 * Called whenever a player loses a country. Their last country means they are
 * out of the game; losing the capital means the flag moves to another country
 * they still hold.
 */
export async function settleCountryLoss(db: D1Database, playerId: string): Promise<boolean> {
	const { results } = await db
		.prepare('SELECT id FROM countries WHERE owner_id = ? ORDER BY id')
		.bind(playerId)
		.all<{ id: string }>();

	if (results.length === 0) {
		await eliminatePlayer(db, playerId);
		return true;
	}

	const player = await findPlayer(db, playerId);
	const holdsCapital = player?.capital_country_id
		? results.some((row) => row.id === player.capital_country_id)
		: false;
	if (!holdsCapital) {
		await db.prepare('UPDATE players SET capital_country_id = ? WHERE id = ?').bind(results[0].id, playerId).run();
	}
	return false;
}

/** Removes a player for good: their inventory, their battles and their token. */
export async function eliminatePlayer(db: D1Database, playerId: string): Promise<void> {
	await db.batch([
		db.prepare('DELETE FROM inventory WHERE player_id = ?').bind(playerId),
		db.prepare('UPDATE players SET capital_country_id = NULL WHERE id = ?').bind(playerId),
		db.prepare('DELETE FROM players WHERE id = ?').bind(playerId),
	]);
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
