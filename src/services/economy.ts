import { COUNTRY_REGEN_PER_DAY, INCOME_OFFLINE_CAP_SECONDS, SECONDS_PER_DAY, dailyIncomeOf } from '../config';
import type { CountryRow, PlayerRow } from '../db';
import { NEUTRAL_EFFECTS, applyPct, populationTaxPerDay, type Effects } from './country-effects';
import { capitalProfile, type CountryProfile } from './profiles';

export interface AccruedPlayer {
	player: PlayerRow;
	incomePerDay: number;
	mineIncomePerDay: number;
	taxPerDay: number;
	offlineCapSeconds: number;
	earned: number;
	profile: CountryProfile | null;
	effects: Effects;
}

/**
 * Mines pay continuously, so money is credited the moment it is read instead of
 * by a cron. Offline time is capped to keep a returning player from snowballing.
 */
export async function accrueIncome(db: D1Database, player: PlayerRow, now: number): Promise<AccruedPlayer> {
	const { results } = await db
		.prepare('SELECT item_id, quantity FROM inventory WHERE player_id = ? AND quantity > 0')
		.bind(player.id)
		.all<{ item_id: string; quantity: number }>();

	const profile = await capitalProfile(db, player);
	const effects = profile?.effects ?? NEUTRAL_EFFECTS;

	const mineIncomePerDay = applyPct(
		dailyIncomeOf(results.map((row) => [row.item_id, row.quantity] as [string, number])),
		effects.incomePct,
	);
	const taxPerDay = profile ? applyPct(populationTaxPerDay(profile.population, profile.gdpPerCapita), effects.taxPct) : 0;
	const incomePerDay = mineIncomePerDay + taxPerDay;
	const offlineCapSeconds = Math.round(applyPct(INCOME_OFFLINE_CAP_SECONDS, effects.offlineCapPct));

	const elapsed = Math.min(Math.max(now - player.last_income_at, 0), offlineCapSeconds);
	const earned = Math.floor((incomePerDay * elapsed) / SECONDS_PER_DAY);

	await db
		.prepare('UPDATE players SET money = money + ?, last_income_at = ? WHERE id = ?')
		.bind(earned, now, player.id)
		.run();

	return {
		player: { ...player, money: player.money + earned, last_income_at: now },
		incomePerDay,
		mineIncomePerDay,
		taxPerDay,
		offlineCapSeconds,
		earned,
		profile,
		effects,
	};
}

/** Country integrity the player would see right now, without writing anything. */
export function projectedIntegrity(country: CountryRow, now: number, regenPct = 0): number {
	if (!country.owner_id) return country.integrity;
	const elapsed = Math.max(0, now - country.integrity_at);
	const regenPerDay = applyPct(COUNTRY_REGEN_PER_DAY, regenPct);
	const regen = Math.floor((regenPerDay * elapsed) / SECONDS_PER_DAY);
	return Math.min(country.max_integrity, country.integrity + regen);
}

/** Writes the regenerated integrity back for the countries a player owns. */
export async function persistRegeneration(
	db: D1Database,
	countries: CountryRow[],
	now: number,
	regenPctOf?: (countryId: string) => number,
): Promise<CountryRow[]> {
	if (countries.length === 0) return [];
	const projected = countries.map((country) => ({
		country,
		integrity: projectedIntegrity(country, now, regenPctOf ? regenPctOf(country.id) : 0),
	}));
	const statements = projected.map(({ country, integrity }) =>
		db.prepare('UPDATE countries SET integrity = ?, integrity_at = ? WHERE id = ?').bind(integrity, now, country.id),
	);
	await db.batch(statements);
	return projected.map(({ country, integrity }) => ({ ...country, integrity, integrity_at: now }));
}
