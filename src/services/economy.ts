import {
	CONSUMER_BASKET,
	COUNTRY_REGEN_PER_DAY,
	HAPPINESS_START,
	INCOME_BOOST_PCT,
	INCOME_OFFLINE_CAP_SECONDS,
	SECONDS_PER_DAY,
	UPKEEP_PER_DAY,
	getItem,
} from '../config';
import type { CountryRow, PlayerRow } from '../db';
import { creditLimitFor, loanRateBp } from './bank';
import { sanctionEffectsFor } from './diplomacy';
import { NEUTRAL_EFFECTS, applyPct, type Effects } from './country-effects';
import { tickMarket } from './market';
import { newsEffectsFor, tickNews, type NewsEffects } from './news';
import { tickEvents } from './events';
import { servicesFor, type SiteServices } from './infrastructure';
import { exportIncomePerDay, COMMODITIES, tickCommodities, tickExtraction, tickIndustry, type ProductionRun } from './industry';
import { tickFactories } from './factories';
import { tickPeople, type PeopleSnapshot } from './people';
import { capitalProfile, type CountryProfile } from './profiles';
import { lawBonus, payTributes, tickStatecraft, type LawBonus, type TributeRun } from './statecraft';
import { NO_WAR_EFFECTS, tributeOf, warEffectsFor, type WarEffects } from './war';
import { utilitySetup, type UtilitySetup } from './utilities';

/**
 * What the collector takes in one day at a given rate. Pure on purpose: the tax
 * screen asks the same question for a rate that is not saved yet, and the answer
 * has to be the arithmetic the treasury will run tomorrow, not an estimate.
 */
export function dailyTaxTake(input: {
	population: number;
	cents: number;
	/** Null when the country keeps no people sheet: the mood does not scale the take. */
	happiness: number | null;
	effectsTaxPct: number;
	newsTaxPct: number;
	sanctionsTaxPct: number;
	warTaxPct: number;
	lawsTaxPct: number;
}): number {
	const base = Math.round((input.population * input.cents) / 100);
	const taxed = applyPct(applyPct(base, input.effectsTaxPct), input.newsTaxPct);
	if (input.happiness === null) return applyPct(taxed, input.lawsTaxPct);
	return Math.round(
		(applyPct(applyPct(applyPct(taxed, input.sanctionsTaxPct), input.warTaxPct), input.lawsTaxPct) * input.happiness) /
			HAPPINESS_START,
	);
}

export interface ConsumptionLine {
	commodity: string;
	nameFa: string;
	/** Units the shops sold in a day. */
	soldPerDay: number;
	/** What those units put in the treasury in a day. */
	incomePerDay: number;
	/** Units the people wanted and did not get. */
	shortfall: number;
}

const COMMODITY_NAMES = new Map(COMMODITIES.map((commodity) => [commodity.id, commodity.nameFa]));

/** Everything on the player's warehouse shelves, by commodity. */
async function commodityShelf(db: D1Database, playerId: string): Promise<Map<string, number>> {
	const { results } = await db
		.prepare('SELECT commodity_id, quantity FROM commodity_holdings WHERE player_id = ?')
		.bind(playerId)
		.all<{ commodity_id: string; quantity: number }>();
	return new Map(results.map((row) => [row.commodity_id, row.quantity]));
}

export interface AccruedPlayer {
	player: PlayerRow;
	/** Mines plus tax, before the army is paid. */
	incomePerDay: number;
	mineIncomePerDay: number;
	taxPerDay: number;
	/** What the country's own ports, plants and hospitals bring in every day. */
	siteIncomePerDay: number;
	/** What the water, power and gas lines bring in every day. */
	utilityIncomePerDay: number;
	/** The utility network as the country screen shows it. */
	utilities: UtilitySetup | null;
	/** How well those centres are working, and what their loss costs in mood. */
	services: SiteServices | null;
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
	/** What the country's own ground sells abroad every day. */
	exportPerDay: number;
	/** What the laws on the books do to tax, output, manpower and research. */
	laws: LawBonus;
	/** What the shops sold to the people and what it paid. */
	consumption: ConsumptionLine[];
	/** Lines and labs that ran during the offline window. */
	production: ProductionRun;
	/** Tribute that left or arrived with this tick. */
	tributes: TributeRun;
}

/**
 * The people's bowls and the tax office pay continuously, so money is credited
 * the moment it is read instead of by a cron. On top of the rice, the people of
 * the player's capital pay tax; the country's traits move both numbers. Offline
 * time is capped, and a country with strategic depth keeps that cap higher.
 *
 * From that income the army is paid every day (crews, fuel, parts) and the World
 * Bank takes its interest; if the balance cannot cover both, the shortfall
 * becomes debt and new money, which is what pushes prices up.
 */
export async function accrueIncome(db: D1Database, player: PlayerRow, now: number): Promise<AccruedPlayer> {
	const state = await tickMarket(db, now);
	// The event engine files what the world throws at the players, once a day.
	await tickEvents(db, now);
	// Blackmail demands lapse, commodities find their price, and tribute comes due.
	await tickStatecraft(db, now);
	await tickCommodities(db, now);
	const tributes = await payTributes(db, player, now);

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
	// The centres themselves: dark water works and closed hospitals turn the
	// people against the government, and a standing port is the only gate to sea.
	const services = profile ? await servicesFor(db, profile.countryId) : null;
	// Water, power and gas: the lines a country lays for its own people. Every
	// level pays the treasury and lifts the mood, so coverage is worth the money.
	const utilities = profile ? await utilitySetup(db, profile).catch(() => null) : null;
	const utilityIncome = utilities?.incomePerDay ?? 0;
	// Land an army sits on pays it every day, whether or not the locals agree.
	const tribute = await tributeOf(db, player.id);
	const laws = profile ? await lawBonus(db, profile.countryId) : { taxPct: 0, incomePct: 0, manpowerPct: 0, researchPct: 0, happiness: 0, active: [] };
	const people = profile
		? await tickPeople(db, {
				profile,
				taxRateCents: player.tax_rate_cents,
				inflationBp: state.inflation_bp,
				news: { ...news, happinessPct: (news.happinessPct ?? 0) + sanctions.happiness + war.happiness + (services?.happiness ?? 0) + (utilities?.mood ?? 0) },
				now,
			})
		: null;

	// The works no longer pay the treasury: their goods go on the shelves. What
	// the people buy over the counter pays, at a rate the population sets, so a
	// country earns from what its farms and factories actually put on the shelf.
	// Every living person pays the same cents a day, so the tax takings follow the
	// population that is left — and a people who hate their government pay less.
	const population = people?.population ?? profile?.population ?? 0;
	const shelf = await commodityShelf(db, player.id);
	const holds = (commodity: string) => shelf.get(commodity) ?? 0;
	const yieldPerDay = new Map<string, number>();
	for (const row of results) {
		const item = getItem(row.item_id);
		if (!item?.yieldCommodity || !item.yieldUnits) continue;
		yieldPerDay.set(item.yieldCommodity, (yieldPerDay.get(item.yieldCommodity) ?? 0) + item.yieldUnits * row.quantity);
	}
	const consumptionPerDay: ConsumptionLine[] = CONSUMER_BASKET.map((good) => {
		const want = (population * good.perThousandPerDay) / 1_000;
		const supply = holds(good.commodity) + (yieldPerDay.get(good.commodity) ?? 0);
		const sold = Math.min(want, supply);
		return {
			commodity: good.commodity,
			nameFa: COMMODITY_NAMES.get(good.commodity) ?? good.commodity,
			soldPerDay: Math.round(sold),
			incomePerDay: Math.round(sold * good.retail),
			shortfall: Math.round(Math.max(0, want - sold)),
		};
	});
	const consumptionIncomePerDay = consumptionPerDay.reduce((sum, line) => sum + line.incomePerDay, 0);
	const mineIncomePerDay = applyPct(
		applyPct(
			applyPct(
				applyPct(applyPct(consumptionIncomePerDay, effects.incomePct), (news.incomePct ?? 0) + (news.minePct ?? 0)),
				sanctions.incomePct,
			),
			war.mineIncomePct,
		),
		laws.incomePct,
	);
	const taxPerDay = profile
		? dailyTaxTake({
				population,
				cents: player.tax_rate_cents,
				happiness: people ? people.happiness : null,
				effectsTaxPct: effects.taxPct,
				newsTaxPct: news.taxPct ?? 0,
				sanctionsTaxPct: sanctions.taxPct,
				warTaxPct: war.taxPct,
				lawsTaxPct: laws.taxPct,
			})
		: 0;
	// The ground itself pays: oil, gas, wheat, gold and rare earths go abroad.
	const exportPerDay = profile && population > 0 ? await exportIncomePerDay(db, profile, population) : 0;
	const upkeepPerDay = applyPct(
		results.reduce((sum, row) => sum + row.quantity * (UPKEEP_PER_DAY[row.item_id] ?? 0), 0),
		news.upkeepPct ?? 0,
	);

	// What the country digs and what its own centres sell pay more, so a player earns faster.
	const boosted = (value: number) => applyPct(value, INCOME_BOOST_PCT);
	const mineIncome = boosted(mineIncomePerDay);
	const siteIncome = boosted(services?.incomePerDay ?? 0);
	const grossPerDay = mineIncome + taxPerDay + tribute.perDay + siteIncome + utilityIncome;
	const netPerDay = grossPerDay - upkeepPerDay;
	const offlineCapSeconds = Math.round(applyPct(INCOME_OFFLINE_CAP_SECONDS, effects.offlineCapPct));
	const elapsed = Math.min(Math.max(now - player.last_income_at, 0), offlineCapSeconds);

	const creditLimit = creditLimitFor(grossPerDay);
	const rateBp = loanRateBp(player.debt, creditLimit);
	// Exports are sold on the market, not credited as cash: the ground's output
	// lands in the warehouse and the player decides when to sell it.
	const earned = Math.floor((grossPerDay * elapsed) / SECONDS_PER_DAY);
	const upkeep = Math.round((upkeepPerDay * elapsed) / SECONDS_PER_DAY);
	const interest = Math.round((player.debt * rateBp * elapsed) / 10_000 / SECONDS_PER_DAY);

	let money = player.money + earned - upkeep - interest;
	// Lines and laboratories run through the same window and pay from the treasury.
	const wallet = { ...player, money };
	let produced: ProductionRun = { produced: [], cost: 0 };
	if (elapsed >= 1) {
		await tickExtraction(db, wallet, now);
		// The shops sell to the people: today's basket leaves the warehouse.
		const stale: D1PreparedStatement[] = [];
		for (const good of CONSUMER_BASKET) {
			const want = ((population * good.perThousandPerDay) / 1_000) * (elapsed / SECONDS_PER_DAY);
			if (want <= 0) continue;
			stale.push(
				db
					.prepare('UPDATE commodity_holdings SET quantity = MAX(0, quantity - ?) WHERE player_id = ? AND commodity_id = ?')
					.bind(want, player.id, good.commodity),
			);
		}
		if (stale.length > 0) await db.batch(stale);
		await tickFactories(db, wallet, now);
		produced = (await tickIndustry(db, wallet, elapsed, now)).production;
	}
	money = wallet.money;
	let debt = player.debt + interest;
	let printed = 0;
	if (money < 0) {
		// Unpaid bills are borrowed from the future: the shortfall becomes debt and money.
		printed = -money;
		debt += printed;
		money = 0;
	}

	// Nothing accrued inside this window, so the clock must not move either: a read
	// that settles nothing would otherwise hand the next second's income to a later read.
	const settled = elapsed > 0 || printed > 0;
	if (settled) {
		const statements = [
			db.prepare('UPDATE players SET money = ?, debt = ?, last_income_at = ? WHERE id = ?').bind(money, debt, now, player.id),
		];
		if (printed > 0) {
			statements.push(db.prepare('UPDATE economy_state SET printed = printed + ? WHERE id = 1').bind(printed));
		}
		await db.batch(statements);
	}

	return {
		player: { ...player, money, debt, last_income_at: settled ? now : player.last_income_at },
		incomePerDay: grossPerDay,
		mineIncomePerDay: mineIncome,
		taxPerDay,
		siteIncomePerDay: siteIncome,
		utilityIncomePerDay: utilityIncome,
		utilities,
		services,
		tributePerDay: tribute.perDay,
		upkeepPerDay,
		interestPerDay: Math.round((debt * rateBp) / 10_000),
		netPerDay: netPerDay - Math.round((debt * rateBp) / 10_000),
		offlineCapSeconds,
		consumption: consumptionPerDay,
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
		exportPerDay,
		laws,
		production: produced,
		tributes,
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
