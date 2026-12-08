import {
	COUNTRY_REGEN_PER_DAY,
	HAPPINESS_START,
	INCOME_OFFLINE_CAP_SECONDS,
	SECONDS_PER_DAY,
	UPKEEP_PER_DAY,
	dailyIncomeOf,
} from '../config';
import type { CountryRow, PlayerRow } from '../db';
import { creditLimitFor, loanRateBp } from './bank';
import { sanctionEffectsFor } from './diplomacy';
import { NEUTRAL_EFFECTS, applyPct, type Effects } from './country-effects';
import { tickMarket } from './market';
import { newsEffectsFor, tickNews, type NewsEffects } from './news';
import { tickEvents } from './events';
import { tickPeople, type PeopleSnapshot } from './people';
import { capitalProfile, type CountryProfile } from './profiles';
import { NO_WAR_EFFECTS, tributeOf, warEffectsFor, type WarEffects } from './war';

export interface AccruedPlayer {
	player: PlayerRow;
	/** Mines plus tax, before the army is paid. */
	incomePerDay: number;
	mineIncomePerDay: number;
	taxPerDay: number;
	/** What the provinces this player occupies pay every day. */
	tributePerDay: number;
	/** Salaries, fuel and parts for every missile, battery and tank. */
	upkeepPerDay: number;
	interestPerDay: number;
	netPerDay: number;
	offlineCapSeconds: number;
	earned: number;
	debt: number;
	creditLimit: number;
	loanRateBpPerDay: number;
	inflationBp: number;
	profile: CountryProfile | null;
	effects: Effects;
	/** What the headlines add to or take from this country right now. */
	news: NewsEffects;
	/** What a war has broken: refineries, power plants, ports and barracks. */
	war: WarEffects;
	/** The people of the capital: how many, how they feel, what they have lost. */
	people: PeopleSnapshot | null;
}

/**
 * Mines pay continuously, so money is credited the moment it is read instead of
 * by a cron. On top of the mines, the people of the player's capital pay tax; the
 * country's traits move both numbers. Offline time is capped, and a country with
 * strategic depth keeps that cap higher.
 *
 * From that income the army is paid every day (crews, fuel, parts) and the World
 * Bank takes its interest; if the balance cannot cover both, the shortfall
 * becomes debt and new money, which is what pushes prices up.
 */
export async function accrueIncome(db: D1Database, player: PlayerRow, now: number): Promise<AccruedPlayer> {
	const state = await tickMarket(db, now);
	// The event engine files what the world throws at the players, once a day.
	await tickEvents(db, now);

	const { results } = await db
		.prepare('SELECT item_id, quantity FROM inventory WHERE player_id = ? AND quantity > 0')
		.bind(player.id)
		.all<{ item_id: string; quantity: number }>();

	const profile = await capitalProfile(db, player);
	const effects = profile?.effects ?? NEUTRAL_EFFECTS;
	// The headlines move the same levers the national traits do; the trait sheet
	// sets the base and the news of today scales it.
	const news = newsEffectsFor(await tickNews(db, now), profile?.countryId ?? null);
	// Sanctions squeeze the country they name, on top of the headlines.
	const sanctions = profile ? await sanctionEffectsFor(db, profile.countryId) : { incomePct: 0, taxPct: 0, happiness: 0 };
	// A country at war runs on what is still standing: a burnt refinery costs it
	// money and a dark power plant costs it mood until it pays to rebuild.
	const war = profile ? await warEffectsFor(db, profile.countryId) : NO_WAR_EFFECTS;
	// Land an army sits on pays it every day, whether or not the locals agree.
	const tribute = await tributeOf(db, player.id);
	const people = profile
		? await tickPeople(db, {
				profile,
				taxRateCents: player.tax_rate_cents,
				inflationBp: state.inflation_bp,
				news: { ...news, happinessPct: (news.happinessPct ?? 0) + sanctions.happiness + war.happiness },
				now,
			})
		: null;

	const mineIncomePerDay = applyPct(
		applyPct(
			applyPct(
				applyPct(
					dailyIncomeOf(results.map((row) => [row.item_id, row.quantity] as [string, number])),
					effects.incomePct,
				),
				(news.incomePct ?? 0) + (news.minePct ?? 0),
			),
			sanctions.incomePct,
		),
		war.mineIncomePct,
	);
	// Every living person pays the same cents a day, so the takings follow the
	// population that is left — and a people who hate their government pay less.
	const population = people?.population ?? profile?.population ?? 0;
	const taxBase = profile ? Math.round((population * player.tax_rate_cents) / 100) : 0;
	const taxed = applyPct(applyPct(taxBase, effects.taxPct), news.taxPct ?? 0);
	const taxPerDay = people ? Math.round((applyPct(applyPct(taxed, sanctions.taxPct), war.taxPct) * people.happiness) / HAPPINESS_START) : taxed;
	const upkeepPerDay = applyPct(
		results.reduce((sum, row) => sum + row.quantity * (UPKEEP_PER_DAY[row.item_id] ?? 0), 0),
		news.upkeepPct ?? 0,
	);

	const grossPerDay = mineIncomePerDay + taxPerDay + tribute.perDay;
	const netPerDay = grossPerDay - upkeepPerDay;
	const offlineCapSeconds = Math.round(applyPct(INCOME_OFFLINE_CAP_SECONDS, effects.offlineCapPct));
	const elapsed = Math.min(Math.max(now - player.last_income_at, 0), offlineCapSeconds);

	const creditLimit = creditLimitFor(grossPerDay);
	const rateBp = loanRateBp(player.debt, creditLimit);
	const earned = Math.floor((grossPerDay * elapsed) / SECONDS_PER_DAY);
	const upkeep = Math.round((upkeepPerDay * elapsed) / SECONDS_PER_DAY);
	const interest = Math.round((player.debt * rateBp * elapsed) / 10_000 / SECONDS_PER_DAY);

	let money = player.money + earned - upkeep - interest;
	let debt = player.debt + interest;
	let printed = 0;
	if (money < 0) {
		// Unpaid bills are borrowed from the future: the shortfall becomes debt and money.
		printed = -money;
		debt += printed;
		money = 0;
	}

	const statements = [
		db.prepare('UPDATE players SET money = ?, debt = ?, last_income_at = ? WHERE id = ?').bind(money, debt, now, player.id),
	];
	if (printed > 0) {
		statements.push(db.prepare('UPDATE economy_state SET printed = printed + ? WHERE id = 1').bind(printed));
	}
	await db.batch(statements);

	return {
		player: { ...player, money, debt, last_income_at: now },
		incomePerDay: grossPerDay,
		mineIncomePerDay,
		taxPerDay,
		tributePerDay: tribute.perDay,
		upkeepPerDay,
		interestPerDay: Math.round((debt * rateBp) / 10_000),
		netPerDay: netPerDay - Math.round((debt * rateBp) / 10_000),
		offlineCapSeconds,
		earned: earned - upkeep - interest,
		debt,
		creditLimit,
		loanRateBpPerDay: rateBp,
		inflationBp: state.inflation_bp,
		profile,
		effects,
		news,
		war,
		people,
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
