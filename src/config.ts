/**
 * Every tunable number of the game lives here. Change a value, deploy, and the
 * whole backend follows: prices, income and combat are never hard-coded elsewhere.
 */

export const STARTING_MONEY = 500_000_000;
export const INCOME_OFFLINE_CAP_SECONDS = 24 * 60 * 60;
export const COUNTRY_MAX_INTEGRITY = 5_000;
export const COUNTRY_REGEN_PER_DAY = 1_500;
export const ATTACK_COOLDOWN_SECONDS = 30;
export const MAX_MISSILES_PER_ATTACK = 50;
export const MAX_ITEMS_PER_PURCHASE = 50;
export const LEADERBOARD_SIZE = 50;

export const SECONDS_PER_DAY = 86_400;

/**
 * National traits are balanced against one common budget: every trait is worth
 * TRAIT_POWER points, and a point of a discount or a cooldown is cheaper than a
 * point of income or damage because it only pays while something is bought.
 */
export const TRAIT_POWER = 12;
export const TRAIT_POWER_TOLERANCE = 0.6;

export const TRAIT_POWER_WEIGHTS: Record<
	| 'incomePct'
	| 'taxPct'
	| 'damagePct'
	| 'interceptPct'
	| 'armorPct'
	| 'missileCostPct'
	| 'defenseCostPct'
	| 'cooldownPct'
	| 'regenPct'
	| 'offlineCapPct'
	| 'captureResistPct'
	| 'startMoneyPct',
	number
> = {
	incomePct: 1,
	taxPct: 1,
	damagePct: 1,
	interceptPct: 1,
	armorPct: 1,
	missileCostPct: 0.7,
	defenseCostPct: 0.7,
	cooldownPct: 0.7,
	regenPct: 0.8,
	offlineCapPct: 0.5,
	captureResistPct: 1,
	startMoneyPct: 0.5,
};

/**
 * Tax is collected per person, per day, in cents: at the 2-cent default Iran
 * (91.5M people) pays about $1.8M a day and Singapore (5.8M) about $117k — the
 * size of the population is what decides it.
 */
export const TAX_RATE_DEFAULT_CENTS = 2;
export const TAX_RATE_MAX_CENTS = 100;

/**
 * Keeping a unit in service costs money every day: crews draw a salary, tanks
 * burn fuel, radars need power and spare parts. A missile is a round of
 * ammunition, a defense battery is a crew that stays on duty, so a battery costs
 * many times a missile of its own tier.
 */
export const UPKEEP_PER_DAY: Record<string, number> = {
	missile_1: 40_000,
	missile_2: 120_000,
	missile_3: 400_000,
	defense_1: 200_000,
	defense_2: 600_000,
	defense_3: 1_500_000,
	tank_1: 250_000,
};

/**
 * The market: every purchase takes stock off the world market and adds demand,
 * and every day the world produces more stock, so prices drift back home. The
 * price stays inside MARKET_MIN_RATIO..MARKET_MAX_RATIO of the catalogue price
 * whatever the inflation is.
 */
export const MARKET_MIN_RATIO = 0.6;
export const MARKET_MAX_RATIO = 3;
export const MARKET_ELASTICITY = 0.8;
export const MARKET_DAILY_SUPPLY = 20;
export const MARKET_DEMAND_HALF_LIFE_HOURS = 12;
export const MARKET_TICK_SECONDS = 60;

/**
 * Inflation is money printed against the money that already exists: World Bank
 * loans and unpaid army salaries are new money, and prices follow it. It fades
 * on its own as the printed money is absorbed.
 */
export const INFLATION_MAX_BP = 3000;
export const INFLATION_DECAY_BP_PER_DAY = 50;
export const INFLATION_PRINT_FACTOR = 0.3;

/**
 * World Bank credit: the line is 90 days of the country's income, the daily
 * interest starts at 0.30% and climbs to 1.20% as the debt eats the line.
 */
export const LOAN_MIN_RATE_BP_PER_DAY = 30;
export const LOAN_MAX_RATE_BP_PER_DAY = 120;
export const LOAN_RATE_RISE_BP = 90;
export const LOAN_TERM_DAYS = 7;
export const LOAN_INCOME_DAYS = 90;
export const LOAN_LIMIT_CAP = 3_000_000_000;
export const LOAN_MIN_AMOUNT = 10_000_000;

/**
 * The world news: a new world event every six hours and a new country event every
 * four, at most a few active at once, and a battle headline whenever a country is
 * captured. Severity scales the effects of a template.
 */
export const NEWS_WORLD_INTERVAL_SECONDS = 6 * 60 * 60;
export const NEWS_COUNTRY_INTERVAL_SECONDS = 4 * 60 * 60;
export const NEWS_MAX_ACTIVE_WORLD = 3;
export const NEWS_MAX_ACTIVE_COUNTRY = 6;
export const NEWS_HISTORY_SECONDS = 24 * 60 * 60;
export const NEWS_SEVERITY_SCALE: Record<number, number> = { 1: 0.6, 2: 1, 3: 1.5 };

export type ItemKind = 'mine' | 'missile' | 'defense' | 'tank';

export interface GameItem {
	id: string;
	kind: ItemKind;
	name: string;
	nameFa: string;
	price: number;
	/** Missile and defense class: a defense only stops missiles of its own tier or lower. */
	tier?: number;
	/** Mines: money produced per 24 hours. */
	dailyIncome?: number;
	/** Missiles: damage dealt to a country when the missile gets through. */
	damage?: number;
	/** Defenses: how many incoming missiles one unit can stop per battle. */
	capacity?: number;
	/** Tanks: damage one unit absorbs before it is destroyed. */
	armor?: number;
}

export const CATALOG: GameItem[] = [
	{
		id: 'mine_gold',
		kind: 'mine',
		name: 'Gold mine',
		nameFa: 'معدن طلا',
		price: 100_000_000,
		dailyIncome: 10_000_000,
	},
	{
		id: 'mine_oil',
		kind: 'mine',
		name: 'Oil field',
		nameFa: 'میدان نفت',
		price: 250_000_000,
		dailyIncome: 28_000_000,
	},
	{
		id: 'mine_diamond',
		kind: 'mine',
		name: 'Diamond mine',
		nameFa: 'معدن الماس',
		price: 600_000_000,
		dailyIncome: 75_000_000,
	},
	{
		id: 'missile_1',
		kind: 'missile',
		name: 'Missile M1',
		nameFa: 'موشک M1',
		price: 3_000_000,
		tier: 1,
		damage: 120,
	},
	{
		id: 'missile_2',
		kind: 'missile',
		name: 'Missile M2',
		nameFa: 'موشک M2',
		price: 9_000_000,
		tier: 2,
		damage: 400,
	},
	{
		id: 'missile_3',
		kind: 'missile',
		name: 'Missile M3',
		nameFa: 'موشک M3',
		price: 20_000_000,
		tier: 3,
		damage: 1_000,
	},
	{
		id: 'defense_1',
		kind: 'defense',
		name: 'Air defense D1',
		nameFa: 'پدافند D1',
		price: 20_000_000,
		tier: 1,
		capacity: 15,
	},
	{
		id: 'defense_2',
		kind: 'defense',
		name: 'Air defense D2',
		nameFa: 'پدافند D2',
		price: 60_000_000,
		tier: 2,
		capacity: 30,
	},
	{
		id: 'defense_3',
		kind: 'defense',
		name: 'Air defense D3',
		nameFa: 'پدافند D3',
		price: 150_000_000,
		tier: 3,
		capacity: 50,
	},
	{
		id: 'tank_1',
		kind: 'tank',
		name: 'Tank T1',
		nameFa: 'تانک T1',
		price: 40_000_000,
		armor: 200,
	},
];

const ITEMS_BY_ID = new Map(CATALOG.map((item) => [item.id, item]));

export function getItem(itemId: string): GameItem | undefined {
	return ITEMS_BY_ID.get(itemId);
}

/** Daily income of one inventory, in dollars. */
export function dailyIncomeOf(quantities: Iterable<[string, number]>): number {
	let total = 0;
	for (const [itemId, quantity] of quantities) {
		const item = getItem(itemId);
		if (item?.kind === 'mine' && item.dailyIncome) total += item.dailyIncome * quantity;
	}
	return total;
}

/**
 * The people. Births and deaths follow the country's wealth (rich societies grow
 * slower), mood drifts toward what their government and the world are doing to
 * them, and a war is paid for in lives, not only in money.
 */
export const PEOPLE_GROWTH_BP_PER_DAY = 10;
export const PEOPLE_WEALTH_GROWTH_WEIGHT = 2.2;
export const PEOPLE_MIN_GROWTH_BP_PER_DAY = -8;
export const PEOPLE_MAX_GROWTH_BP_PER_DAY = 14;
export const HAPPINESS_START = 50;
export const HAPPINESS_DRIFT_PER_DAY = 6;
export const HAPPINESS_REVOLT_AT = 15;
export const REVOLT_INTEGRITY_PER_DAY = 60;
export const TAX_UNHAPPINESS_PER_CENT = 6;
export const INFLATION_UNHAPPINESS_PER_100BP = 3;
/** Share of the population killed per full integrity bar of damage. */
export const CIVILIAN_CASUALTY_SHARE = 0.004;
export const MOOD_TRAUMA_FACTOR = 1_200;
export const SOLDIERS_PER_TANK = 200;
export const SOLDIERS_PER_DEFENSE = 300;
/** Adults who can be called up: this share of the population. */
export const MANPOWER_SHARE = 0.008;
/** A strike that kills this share of the population becomes a domestic story. */
export const MASS_CASUALTY_SHARE = 0.0002;

/**
 * Batteries are crews, not concrete: a strike that lands on at least this share
 * of the integrity bar takes one with it, and heavier damage takes more.
 */
export const BATTERY_LOSS_DAMAGE_SHARE = 0.1;
