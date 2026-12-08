import { COUNTRY_REGEN_PER_DAY, INCOME_OFFLINE_CAP_SECONDS, SECONDS_PER_DAY, dailyIncomeOf } from '../config';
import type { CountryRow, PlayerRow } from '../db';

export interface AccruedPlayer {
	player: PlayerRow;
	incomePerDay: number;
	earned: number;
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

	const incomePerDay = dailyIncomeOf(results.map((row) => [row.item_id, row.quantity] as [string, number]));
	const elapsed = Math.min(Math.max(now - player.last_income_at, 0), INCOME_OFFLINE_CAP_SECONDS);
	const earned = Math.floor((incomePerDay * elapsed) / SECONDS_PER_DAY);

	await db
		.prepare('UPDATE players SET money = money + ?, last_income_at = ? WHERE id = ?')
		.bind(earned, now, player.id)
		.run();

	return {
		player: { ...player, money: player.money + earned, last_income_at: now },
		incomePerDay,
		earned,
	};
}

/** Country integrity the player would see right now, without writing anything. */
export function projectedIntegrity(country: CountryRow, now: number): number {
	if (!country.owner_id) return country.integrity;
	const elapsed = Math.max(0, now - country.integrity_at);
	const regen = Math.floor((COUNTRY_REGEN_PER_DAY * elapsed) / SECONDS_PER_DAY);
	return Math.min(country.max_integrity, country.integrity + regen);
}

/** Writes the regenerated integrity back for the countries a player owns. */
export async function persistRegeneration(db: D1Database, countries: CountryRow[], now: number): Promise<CountryRow[]> {
	if (countries.length === 0) return [];
	const statements = countries.map((country) =>
		db
			.prepare('UPDATE countries SET integrity = ?, integrity_at = ? WHERE id = ?')
			.bind(projectedIntegrity(country, now), now, country.id),
	);
	await db.batch(statements);
	return countries.map((country) => ({ ...country, integrity: projectedIntegrity(country, now), integrity_at: now }));
}
