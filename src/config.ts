/**
 * Every tunable number of the game lives here. Change a value, deploy, and the
 * whole backend follows: prices, income and combat are never hard-coded elsewhere.
 */

export const STARTING_MONEY = 750_000_000;
/** Every source of income pays this much more, so the treasury grows faster. */
export const INCOME_BOOST_PCT = 50;
export const INCOME_OFFLINE_CAP_SECONDS = 24 * 60 * 60;
export const COUNTRY_MAX_INTEGRITY = 5_000;
export const COUNTRY_REGEN_PER_DAY = 1_500;
export const ATTACK_COOLDOWN_SECONDS = 30;
/** A strike flies: distance / missile speed, clamped so nothing lands instantly. */
export const MISSILE_MIN_FLIGHT_SECONDS = 4;
export const MISSILE_MAX_FLIGHT_SECONDS = 300;
/** Missiles fly at the speed of their real airframe: the fastest one needs about
 * 45 seconds to cross America to China, and a slow cruise missile takes minutes. */
export const MISSILE_FLIGHT_SPEEDUP = 1;
/** Used when a missile type carries no speed of its own. */
export const DEFAULT_MISSILE_SPEED_KMPS = 120;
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
export const TAX_RATE_DEFAULT_CENTS = 10;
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

export type ItemKind = 'mine' | 'farm' | 'missile' | 'defense' | 'tank';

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
	/** Mines and farms: the raw material one unit digs up per day, into the warehouse. */
	yieldCommodity?: string;
	yieldUnits?: number;
	/** Missiles: damage dealt to a country when the missile gets through. */
	damage?: number;
	/** Missiles: map kilometres per second. A strike's flight time is distance / this. */
	speedKmPerSec?: number;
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
		yieldCommodity: 'gold',
		yieldUnits: 250,
	},
	{
		id: 'mine_oil',
		kind: 'mine',
		name: 'Oil field',
		nameFa: 'میدان نفت',
		price: 250_000_000,
		yieldCommodity: 'oil',
		yieldUnits: 800,
	},
	{
		id: 'mine_diamond',
		kind: 'mine',
		name: 'Diamond mine',
		nameFa: 'معدن الماس',
		price: 600_000_000,
		yieldCommodity: 'diamond',
		yieldUnits: 150,
	},
	{
		id: 'mine_iron',
		kind: 'mine',
		name: 'Iron ore mine',
		nameFa: 'معدن آهن',
		price: 80_000_000,
		yieldCommodity: 'ore',
		yieldUnits: 1_200,
	},
	{
		id: 'mine_coal',
		kind: 'mine',
		name: 'Coal mine',
		nameFa: 'معدن زغال‌سنگ',
		price: 120_000_000,
		yieldCommodity: 'coal',
		yieldUnits: 1_200,
	},
	// Farms are mines of the field: they fill the warehouse with a crop, and only
	// the rice the people eat turns into money, at a rate the population sets.
	{
		id: 'farm_wheat',
		kind: 'farm',
		name: 'Wheat farm',
		nameFa: 'مزرعه گندم',
		price: 30_000_000,
		yieldCommodity: 'wheat',
		yieldUnits: 1_000,
	},
	{
		id: 'farm_rice',
		kind: 'farm',
		name: 'Rice paddy',
		nameFa: 'مزرعه برنج',
		price: 45_000_000,
		yieldCommodity: 'rice',
		yieldUnits: 1_200,
	},
	{
		id: 'farm_barley',
		kind: 'farm',
		name: 'Barley farm',
		nameFa: 'مزرعه جو',
		price: 35_000_000,
		yieldCommodity: 'barley',
		yieldUnits: 1_100,
	},
	// Missiles are real airframes: each carries its own warhead, its own price
	// and its own speed, so a hypersonic salvo lands long before a cruise one.
	{
		id: 'missile_1',
		kind: 'missile',
		name: 'Fateh-110',
		nameFa: 'فاتح-۱۱۰',
		price: 3_000_000,
		tier: 1,
		damage: 120,
		speedKmPerSec: 95,
	},
	{
		id: 'missile_2',
		kind: 'missile',
		name: 'Iskander-M',
		nameFa: 'اسکندر-ام',
		price: 9_000_000,
		tier: 2,
		damage: 400,
		speedKmPerSec: 135,
	},
	{
		id: 'missile_3',
		kind: 'missile',
		name: 'Fattah-2',
		nameFa: 'فتاح-۲',
		price: 20_000_000,
		tier: 3,
		damage: 1_000,
		speedKmPerSec: 250,
	},
	{
		id: 'missile_4',
		kind: 'missile',
		name: 'Tomahawk',
		nameFa: 'تاماهاوک',
		price: 7_500_000,
		tier: 2,
		damage: 360,
		speedKmPerSec: 55,
	},
	{
		id: 'missile_5',
		kind: 'missile',
		name: 'DF-41',
		nameFa: 'دی‌اف-۴۱',
		price: 26_000_000,
		tier: 3,
		damage: 1_300,
		speedKmPerSec: 175,
	},
	{
		id: 'missile_6',
		kind: 'missile',
		name: 'Minuteman III',
		nameFa: 'مینوتمن ۳',
		price: 24_000_000,
		tier: 3,
		damage: 1_250,
		speedKmPerSec: 170,
	},
	{
		id: 'missile_7',
		kind: 'missile',
		name: 'BrahMos',
		nameFa: 'براهموز',
		price: 8_000_000,
		tier: 2,
		damage: 380,
		speedKmPerSec: 130,
	},
	{
		id: 'missile_8',
		kind: 'missile',
		name: 'GBU-57 MOP',
		nameFa: 'سنگرشکن',
		price: 40_000_000,
		tier: 4,
		damage: 120,
		speedKmPerSec: 60,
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

/** How much rice one person eats a day, in warehouse units. */
export const RICE_UNITS_PER_PERSON_DAY = 0.00005;
/** What a unit of rice from the bowl of the people is worth to the treasury. */
export const RICE_RETAIL_PRICE = 2_600;

/**
 * Water, power and gas: the network a country lays across its own soil. The
 * wider it reaches, the more the treasury takes and the better the people live;
 * land is the limit, so a small country runs out of room long before a big one,
 * and every level costs more than the one before it.
 */
export const UTILITY_KINDS = ['water', 'power', 'gas'] as const;
export type UtilityKind = (typeof UTILITY_KINDS)[number];
export const UTILITY_LABELS: Record<UtilityKind, string> = { water: 'آب', power: 'برق', gas: 'گاز' };
export const UTILITY_BASE_PRICE = 3_000_000;
export const UTILITY_PRICE_GROWTH = 1.32;
/** Dollars a day one level brings in a country of the reference size. */
export const UTILITY_INCOME_PER_LEVEL = 200_000;
export const UTILITY_POP_REFERENCE = 20_000_000;
/** Land one level of one network covers, in km². */
export const UTILITY_AREA_PER_LEVEL = 60_000;
export const UTILITY_MIN_LEVELS = 2;
export const UTILITY_MAX_LEVELS = 25;
/** Mood points a fully covered country gains. */
export const UTILITY_MOOD_MAX = 12;

/**
 * What the people buy over the counter. Each good is eaten at a rate the
 * population sets, and the treasury takes the retail price for every unit sold;
 * whatever the shops cannot fill is simply not sold, so a workshop that feeds
 * the shops earns, and an empty warehouse earns nothing.
 */
export interface ConsumerGood {
	commodity: string;
	/** Units one thousand people buy in a day. */
	perThousandPerDay: number;
	/** What the treasury takes for one unit sold over the counter. */
	retail: number;
}

/**
 * The shop counter pays a little more than it used to: the whole basket was
 * lifted once, so a country that fills its shelves earns a living from them.
 */
export const BASKET_RETAIL_LIFT = 1.35;

function scaledRetail(base: number): number {
	return Math.round(base * BASKET_RETAIL_LIFT);
}

export const CONSUMER_BASKET: ConsumerGood[] = [
	{ commodity: 'rice', perThousandPerDay: RICE_UNITS_PER_PERSON_DAY * 1_000, retail: RICE_RETAIL_PRICE },
	{ commodity: 'flour', perThousandPerDay: 0.04, retail: scaledRetail(260) },
	{ commodity: 'feed', perThousandPerDay: 0.012, retail: scaledRetail(900) },
	{ commodity: 'petrol', perThousandPerDay: 0.03, retail: scaledRetail(220) },
	{ commodity: 'diesel', perThousandPerDay: 0.02, retail: scaledRetail(200) },
	{ commodity: 'cloth', perThousandPerDay: 0.012, retail: scaledRetail(520) },
	{ commodity: 'paper', perThousandPerDay: 0.008, retail: scaledRetail(420) },
	{ commodity: 'glass', perThousandPerDay: 0.006, retail: scaledRetail(320) },
	{ commodity: 'cement', perThousandPerDay: 0.02, retail: scaledRetail(160) },
	{ commodity: 'plastic', perThousandPerDay: 0.01, retail: scaledRetail(300) },
	{ commodity: 'tyres', perThousandPerDay: 0.002, retail: scaledRetail(800) },
	{ commodity: 'chemicals', perThousandPerDay: 0.004, retail: scaledRetail(640) },
	{ commodity: 'electronics', perThousandPerDay: 0.001, retail: scaledRetail(2_600) },
	{ commodity: 'malt', perThousandPerDay: 0.02, retail: scaledRetail(1_400) },
	{ commodity: 'vehicles', perThousandPerDay: 0.0002, retail: scaledRetail(6_500) },
];

/**
 * What one unit of hardware eats besides money. The lines cannot build a
 * missile out of an empty warehouse: steel, explosives and parts come first.
 */
export const PRODUCTION_UNIT_INPUTS: Record<string, { commodity: string; units: number }[]> = {
	missile_1: [
		{ commodity: 'steel', units: 6 },
		{ commodity: 'explosives', units: 4 },
		{ commodity: 'ammo', units: 8 },
	],
	missile_2: [
		{ commodity: 'steel', units: 10 },
		{ commodity: 'explosives', units: 8 },
		{ commodity: 'ammo', units: 14 },
		{ commodity: 'electronics', units: 2 },
	],
	missile_3: [
		{ commodity: 'steel', units: 16 },
		{ commodity: 'explosives', units: 12 },
		{ commodity: 'electronics', units: 6 },
		{ commodity: 'chemicals', units: 4 },
	],
	defense_2: [
		{ commodity: 'steel', units: 14 },
		{ commodity: 'aluminium', units: 8 },
		{ commodity: 'electronics', units: 10 },
	],
	tank_1: [
		{ commodity: 'steel', units: 20 },
		{ commodity: 'ammo', units: 12 },
		{ commodity: 'machinery', units: 4 },
		{ commodity: 'electronics', units: 3 },
	],
};

/** Daily income of one inventory, in dollars. */
export function dailyIncomeOf(quantities: Iterable<[string, number]>): number {
	let total = 0;
	for (const [itemId, quantity] of quantities) {
		const item = getItem(itemId);
		if (item?.dailyIncome) total += item.dailyIncome * quantity;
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
/**
 * Mood points the people lose for every cent of tax above the base rate. At 0.6
 * the whole slider is a real choice: a light rate costs a few points, the top of
 * the range costs a country its patience, and nothing is free or instantly fatal.
 */
export const TAX_UNHAPPINESS_PER_CENT = 0.6;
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

/**
 * Diplomacy. Trust runs -100..100 and drifts back toward 0; treaties cost money
 * every day and pay back in trust, trade and warning of an attack. Sanctions
 * squeeze the target's economy in proportion to their severity, and the world
 * remembers an unprovoked war.
 */
export const TRUST_MIN = -100;
/** A power nobody has met yet starts fully trusted, and pacts can push it higher. */
export const TRUST_START = 100;
export const TRUST_MAX = 150;
export const TRUST_DRIFT_PER_DAY = 2;
export const TRUST_ALLY_THRESHOLD = 60;
export const TRUST_HOSTILE_THRESHOLD = -40;

export const TREATY_KINDS = ['non-aggression', 'trade-pact', 'defense-pact', 'alliance'] as const;
export type TreatyKind = (typeof TREATY_KINDS)[number];
/** Daily price of keeping the paper, and the trust it builds when signed. */
export const TREATY_TERMS: Record<TreatyKind, { dailyCost: number; trustGain: number; minTrust: number }> = {
	'non-aggression': { dailyCost: 1_000_000, trustGain: 10, minTrust: 0 },
	'trade-pact': { dailyCost: 2_000_000, trustGain: 15, minTrust: 10 },
	'defense-pact': { dailyCost: 4_000_000, trustGain: 25, minTrust: 40 },
	'alliance': { dailyCost: 6_000_000, trustGain: 40, minTrust: 60 },
};
export const TREATY_PROPOSAL_FEE = 10_000_000;

export const SANCTION_SEVERITY_MAX = 3;
/** Effect per severity level: income and tax shrink, the mood sours. */
export const SANCTION_INCOME_PCT_PER_LEVEL = -6;
export const SANCTION_TAX_PCT_PER_LEVEL = -4;
export const SANCTION_HAPPINESS_PER_LEVEL = -3;
export const SANCTION_COST_PER_LEVEL = 50_000_000;
export const SANCTION_DAYS = 7;

export const COUNCIL_SIZE = 10;
export const COUNCIL_VETO_PLAYERS = 3;
export const RESOLUTION_PASS_SHARE = 0.6;
export const RESOLUTION_VOTING_SECONDS = 48 * 3600;

/** A declared war is honest; a surprise attack is not. */
export const SURPRISE_ATTACK_STANDING_COST = 40;
export const DECLARED_WAR_STANDING_COST = 0;
export const ATTACK_STANDING_COST = 3;
/** Trust lost with the victim of a surprise attack; a formal declaration costs none. */
export const SURPRISE_TRUST_COST = 40;
/** A formal declaration is public: the target gets a full day to prepare. */
export const WAR_DECLARATION_NOTICE_SECONDS = 24 * 3600;
export const STANDING_DRIFT_PER_DAY = 4;
export const STANDING_OUTCAST_AT = 15;
export const PEACE_STANDING_REWARD = 5;

/** Spies: an intel level costs money every day and can be burned by counter-intel. */
export const INTEL_LEVELS = [
	{ level: 1, dailyCost: 1_500_000, setupCost: 10_000_000 },
	{ level: 2, dailyCost: 4_000_000, setupCost: 30_000_000 },
	{ level: 3, dailyCost: 9_000_000, setupCost: 80_000_000 },
] as const;
export const INTEL_MAX_LEVEL = 3;

/**
 * Real war. A country is a set of provinces; a province is held by whoever can
 * put soldiers in it. Ground troops defend their own soil, so the garrison of a
 * province comes from its people, and every barracks standing raises it.
 */
export const ASSET_HEALTH_MAX = 100;
/** Dollars a new factory costs the treasury, and the most one country may run. */
export const FACTORY_BUILD_COST = 35_000_000;
export const FACTORY_MAX_PER_COUNTRY = 14;
/** What a new factory is called, before the province it was raised in. */
export const FACTORY_NAMES = [
	'کارخانه فولادسازی',
	'کارخانه ذوب فلز',
	'کارخانه ماشین‌سازی',
	'کارخانه قطعه‌سازی',
	'کارخانه سیمان',
	'کارخانه نساجی',
	'کارخانه صنایع غذایی',
	'کارخانه الکترونیک',
	'کارخانه لاستیک‌سازی',
	'کارخانه مواد شیمیایی',
	'کارخانه تراکتورسازی',
	'کارخانه ابزار دقیق',
];
/** Missile damage divided by this becomes health points taken off the target. */
export const ASSET_DAMAGE_PER_MISSILE = 12;
/** Share of a province's manpower that is under arms and defending it. */
export const GARRISON_READINESS = 0.45;
/** Ground strength of one tank, in soldiers. */
export const TANK_ASSAULT_TROOPS = 400;
/** Share of the defending garrison (or assaulting troops) lost in one battle. */
export const INVASION_LOSS_SHARE = 0.25;
/** The attacker must bring at least this many soldiers to storm a province. */
export const INVASION_MIN_TROOPS = 1_000;
/** Power ratio a ground attack needs to take the province. */
export const INVASION_WIN_RATIO = 0.55;
/** A capital is dug in: this raises its defence. */
export const CAPITAL_DEFENCE_BONUS = 0.25;
/** Civilians killed per battle, as a share of the province's people. */
export const URBAN_COMBAT_CASUALTY_SHARE = 0.0015;
/** An undeclared ground invasion costs world standing. */
export const INVASION_STANDING_COST = 6;
export const SURPRISE_INVASION_STANDING_COST = 40;

/**
 * What damaged infrastructure does to the country that owns it. Every number is
 * the effect of the asset being reduced from full health to rubble.
 */
export const INFRA_REFINERY_INCOME_PCT = 30;
export const INFRA_POWER_TAX_PCT = 25;
export const INFRA_POWER_HAPPINESS = 12;
export const INFRA_PORT_INTERCEPTION_PCT = 30;
export const INFRA_BARRACKS_DEFENCE_PCT = 35;
export const INFRA_CAPITAL_EXTRA_CASUALTY_PCT = 60;
/** Repairing one health point of an asset costs this much. */
export const INFRA_REPAIR_COST_PER_POINT = 500_000;
/** One repair order fixes up to this many points. */
export const INFRA_REPAIR_MAX_POINTS = 25;

/** A dam that breaks takes this share of the population downstream with it. */
export const FLOOD_CASUALTY_SHARE = 0.0015;
/** Mood points a broken dam costs the country, on top of the deaths. */
export const FLOOD_MOOD_POINTS = 8;

/** Occupied provinces pay this share of their daily wealth to the occupier. */
export const TRIBUTE_DAILY_BP = 1;
/** Civilians killed in one strike or battle that the world calls a massacre. */
export const WAR_CRIME_SHARE = 0.005;
export const WAR_CRIME_STANDING_COST = 20;
/** Beyond this share of a nation dead in one go, the Security Council moves. */
export const ATROCITY_SHARE = 0.02;
export const ATROCITY_STANDING_COST = 35;
export const ATROCITY_SANCTION_SEVERITY = 2;
/** The attacker's own people blame their government for a bloody war. */
export const WAR_WEARINESS_HAPPINESS = 8;

/**
 * The event engine. The world throws something at the players every few days,
 * and a country is hit about once a day; every event repeats only after its own
 * cooldown, so the same earthquake does not come back next week.
 */
export const EVENT_WORLD_INTERVAL_SECONDS = 3 * SECONDS_PER_DAY;
export const EVENT_COUNTRY_INTERVAL_SECONDS = SECONDS_PER_DAY;
export const EVENT_MAX_OPEN_WORLD = 2;
export const EVENT_HISTORY_SECONDS = 30 * SECONDS_PER_DAY;
/** How long a country has to answer an event before it closes itself. */
export const EVENT_RESPONSE_WINDOW_SECONDS = 3 * SECONDS_PER_DAY;
/** Chance that a country whose day has come actually gets an event. */
export const EVENT_COUNTRY_CHANCE = 0.6;

/**
 * Parliament. A law needs half the chamber plus one; a hostile chamber simply
 * votes it down, so an unpopular government cannot legislate its way out.
 */
export const LAW_VOTE_THRESHOLD = 51;
export const LAW_HISTORY_LIMIT = 20;
/** How hard the people push back when a law costs them something they value. */
export const LAW_ANGER_SEATS = 12;

/**
 * Alliances. A bloc answers an attack on any member, and walking out on one
 * costs the founder its reputation with the rest of the world.
 */
export const BLOC_MAX_MEMBERS = 8;
export const BLOC_FOUND_COST = 40_000_000;
export const BLOC_BETRAYAL_STANDING = 12;
/** Two flags at least make an alliance; one alone is only a name on a wall. */
export const BLOC_MIN_MEMBERS = 2;
/** Trust a country needs with every member before it may join. */
export const BLOC_JOIN_MIN_TRUST = 80;
/** Trust the members gain with each other every day of standing together. */
export const BLOC_LOYALTY_TRUST_PER_DAY = 10;
/** Trust lost the moment a country fires on its own alliance. */
export const BLOC_BETRAYAL_TRUST = 50;
/** Share of an ally's arsenal that answers an attack on a member (basis points). */
export const ALLIANCE_VOLLEY_SHARE_BP = 5000;
/** Share of an ally's air defences that cover its own sky for the alliance. */
export const ALLIANCE_INTERCEPT_SHARE_BP = 10000;
/** Share of its tanks an ally sends when a member is invaded. */
export const ALLIANCE_TANK_SUPPORT_BP = 2500;
export const ALLIANCE_TANK_SUPPORT_MAX = 40;

/** Blackmail. A demand is asked for, not offered; a broken payment hurts for longer. */
export const DEMAND_WINDOW_SECONDS = 7 * SECONDS_PER_DAY;
export const DEMAND_MAX_DAYS = 30;
export const DEMAND_MISSED_STANDING = 10;
export const DEMAND_MAX_PER_DAY = 50_000_000;
export const DEMAND_MAX_OIL_PER_DAY = 2_000;

/**
 * Cyber. Sabotage, propaganda and election meddling need a research programme
 * first, cost money every time, and a botched job gets traced back.
 */
export const CYBER_COOLDOWN_SECONDS = 2 * SECONDS_PER_DAY;
export const CYBER_EXPOSURE_CHANCE = 0.25;
export const CYBER_EXPOSURE_STANDING = 15;
export const CYBER_OPERATION_COST: Record<string, number> = {
	sabotage: 25_000_000,
	propaganda: 12_000_000,
	election: 40_000_000,
};
export const CYBER_SABOTAGE_INTEGRITY = 120;

/**
 * Industry. Five commodities the world trades, and what a country pulls out of
 * its own ground or its fields every day before anything is bought.
 */
export const COMMODITY_PRICE_MIN_RATIO = 0.6;
export const COMMODITY_PRICE_MAX_RATIO = 2.5;
export const COMMODITY_ELASTICITY = 0.5;
export const COMMODITY_HOLDING_MAX = 10_000;
/** How much of the gap to the new equilibrium each hourly survey closes. */
export const COMMODITY_PRICE_DRIFT = 0.35;
/** Hard bounds a news shock may push a price to, as a share of the base. */
export const COMMODITY_PRICE_SHOCK_MIN = 0.3;
export const COMMODITY_PRICE_SHOCK_MAX = 3.5;
export const COMMODITY_TRADE_FEE_PCT = 2;
/** Open orders one player may keep on the exchange at once. */
export const COMMODITY_ORDERS_MAX = 12;
export const COMMODITY_ORDER_MAX_QTY = 10_000;
/** How far a limit price may stray from the world reference price. */
export const EXCHANGE_LIMIT_MIN_RATIO = 0.2;
export const EXCHANGE_LIMIT_MAX_RATIO = 5;
/** Price levels shown per side of the book. */
export const EXCHANGE_BOOK_LEVELS = 6;
/** Trades shown in the tape. */
export const EXCHANGE_TAPE_LIMIT = 12;
/** What a country produces per million people per day, before its soil decides. */
export const COMMODITY_BASE_PER_MILLION = 4;
/** Export revenue per unit of commodity a country sells of its own output. */
export const COMMODITY_EXPORT_PER_DAY = 60_000;

/** Production lines turn money into hardware without a shop between. */
export const PRODUCTION_LINE_RATE_PER_DAY: Record<string, number> = {
	missile_1: 6,
	missile_2: 3,
	missile_3: 1,
	defense_2: 2,
	tank_1: 1,
};
export const PRODUCTION_LINE_MAX = 6;
/** Money a line burns per unit it makes, on top of the shop's price. */
export const PRODUCTION_UNIT_COST: Record<string, number> = {
	missile_1: 2_400_000,
	missile_2: 7_200_000,
	missile_3: 16_000_000,
	defense_2: 48_000_000,
	tank_1: 32_000_000,
};

/**
 * Research. Each technology costs money over days and pays back in combat,
 * industry or reach — nothing is unlocked by simply waiting.
 */
export const RESEARCH_TECH_DAYS = 4;
export const RESEARCH_TECH_COST_PER_DAY = 25_000_000;

/** Distance matters: an army that marches a long way arrives weaker. */
export const LOGISTICS_MAX_PENALTY_PCT = 50;
export const LOGISTICS_FULL_PENALTY_KM = 12_000;

/**
 * Cargo on the globe. Distance is real great-circle kilometres, and each way of
 * moving freight has the speed, the appetite and the price tag it has in life:
 * a ship is slow and cheap and swallows a whole silo, a plane is fast, tiny and
 * ruinous, and a truck sits between them but cannot cross water.
 *
 * Seconds are real time, so the speeds are compressed: a container ship that
 * really does 40 km/h covers 16 km of map per second, which turns Tokyo to
 * Tehran into an eight minute voyage instead of eleven days.
 */
export interface CargoModeSpec {
	id: 'sea' | 'land' | 'air';
	nameFa: string;
	/** Map kilometres covered per second of real time. */
	speedKmPerSecond: number;
	/** Time in port, at the border or on the apron before it leaves. */
	handlingSeconds: number;
	/** Units one shipment may carry. */
	capacity: number;
	/** Share of the cargo's value the carrier charges, before distance. */
	freightPct: number;
	/** Extra share of the cargo's value per 10,000 km of route. */
	freightFarPct: number;
	/** Nothing moves for less than the minimum, whatever the cargo is worth. */
	minFreight: number;
}

/**
 * Freight is a share of what the cargo is worth, so a cheap load is never
 * ruined by a flat fee, and the route's length still decides the rest.
 */
export const CARGO_MODES: CargoModeSpec[] = [
	{ id: 'sea', nameFa: 'کشتی', speedKmPerSecond: 16, handlingSeconds: 20, capacity: 600, freightPct: 4, freightFarPct: 2, minFreight: 3_000 },
	{ id: 'land', nameFa: 'زمینی', speedKmPerSecond: 26, handlingSeconds: 12, capacity: 150, freightPct: 9, freightFarPct: 5, minFreight: 6_000 },
	{ id: 'air', nameFa: 'هوایی', speedKmPerSecond: 190, handlingSeconds: 8, capacity: 30, freightPct: 28, freightFarPct: 16, minFreight: 20_000 },
];

export const CARGO_MODE_BY_ID = new Map(CARGO_MODES.map((mode) => [mode.id, mode]));
/** Half the globe: the longest route a cargo can take, in kilometres. */
/** The whole world is three times slower to cross than the first balance pass. */
export const CARGO_TIME_SCALE = 3;
export const CARGO_MAX_ROUTE_KM = 20_000;

/** Countries with no ocean shore: freight leaves them by road, rail or air. */
export const LANDLOCKED_COUNTRIES = ['afghanistan', 'azerbaijan'];

/** Who shares a land border with whom: freight can only roll between these. */
export const LAND_BORDERS: Record<string, string[]> = {
	iran: ['iraq', 'turkey', 'azerbaijan', 'afghanistan', 'pakistan'],
	iraq: ['iran', 'turkey', 'saudi-arabia', 'kuwait'],
	turkey: ['iran', 'iraq', 'greece', 'azerbaijan'],
	'saudi-arabia': ['iraq', 'kuwait', 'qatar', 'uae', 'oman'],
	uae: ['saudi-arabia', 'oman'],
	qatar: ['saudi-arabia'],
	oman: ['saudi-arabia', 'uae'],
	kuwait: ['iraq', 'saudi-arabia'],
	egypt: ['israel'],
	israel: ['egypt'],
	russia: ['china', 'north-korea', 'ukraine', 'poland', 'azerbaijan'],
	germany: ['france', 'poland'],
	france: ['germany', 'italy', 'spain'],
	italy: ['france'],
	spain: ['france'],
	greece: ['turkey'],
	poland: ['germany', 'russia', 'ukraine'],
	ukraine: ['russia', 'poland'],
	'united-states': ['canada', 'mexico'],
	canada: ['united-states'],
	mexico: ['united-states'],
	brazil: ['argentina'],
	argentina: ['brazil'],
	china: ['russia', 'north-korea', 'india', 'pakistan', 'afghanistan', 'vietnam'],
	japan: [],
	'south-korea': ['north-korea'],
	'north-korea': ['south-korea', 'china', 'russia'],
	india: ['china', 'pakistan'],
	pakistan: ['iran', 'afghanistan', 'china', 'india'],
	afghanistan: ['iran', 'pakistan', 'china'],
	australia: [],
	indonesia: ['malaysia'],
	malaysia: ['indonesia', 'thailand', 'singapore'],
	vietnam: ['china'],
	thailand: ['malaysia'],
	singapore: ['malaysia'],
	'south-africa': [],
	nigeria: [],
	azerbaijan: ['iran', 'turkey', 'russia'],
};

/**
 * A satellite is what turns the globe from a map into a radar: buys the right
 * to see every convoy and every fighter in the air. Cheap on purpose, so any
 * player can afford one.
 */
export const SATELLITE_PRICE = 30_000_000;
export const SATELLITE_NAME_FA = 'ماهواره جاسوسی';
/**
 * The second satellite is a reconnaissance bird: it does not watch cargo, it
 * watches missiles, so only its owner sees strikes in the air.
 */
export const RECON_SATELLITE_PRICE = 40_000_000;
export const RECON_SATELLITE_NAME = 'KH-11 KENNEN';
export const RECON_SATELLITE_NAME_FA = 'ماهواره شناسایی KH-11';

/**
 * The third bird is space-based radar: it images through cloud and at night,
 * which is what finding a buried silo takes. Locked behind research, and
 * priced like a national programme.
 */
export const RADAR_SATELLITE_PRICE = 150_000_000;
export const RADAR_SATELLITE_NAME = 'LACROSSE-5';
export const RADAR_SATELLITE_NAME_FA = 'ماهواره رادار لکروس';
export const RADAR_SATELLITE_TECH = 'orbital-imaging';

/**
 * Early warning radar: a ground station the player plants inside their own
 * border or an ally's. A dish that sees far enough to matter, and expensive
 * enough that it is a decision.
 */
export const RADAR_PRICE = 80_000_000;
export const RADAR_RANGE_KM = 2_500;
/** One station answers a salvo by buying batteries for at most this many missiles. */
export const RADAR_AUTO_MISSILES = 100;
/** A country runs at most this many stations before the next one needs a new site. */
export const RADAR_MAX_PER_PLAYER = 4;
/** The batteries the station may buy on its own; the player picks one. */
export const RADAR_DEFENSE_ITEMS = ['defense_1', 'defense_2', 'defense_3'] as const;

/** How many missiles one silo hides before the next one has to be dug. */
export const MISSILE_SILO_CAPACITY = 50;

/** Bunker busters that must reach one silo in a single salvo to crack it open. */
export const SILO_BUSTER_HITS = 6;
/** The shop id of the missile that can open a silo. */
export const SILO_BUSTER_ITEM_ID = 'missile_8';

/** How long a strike keeps its fighters in the air over the front. */
export const FIGHTER_WINDOW_SECONDS = 900;
export const FIGHTERS_MAX = 12;

/**
 * National cohesion. A country is held together by how its people feel: a
 * contented nation is a wall, a miserable one is a door left open. Cohesion
 * never falls below the floor, because even a hated state still has an army.
 */
export const COHESION_FLOOR = 75;
export const COHESION_MAX = 100;

/**
 * How many points of national mood one strategic site costs when it is wrecked
 * from the air. Power first: the lights going out is what people remember.
 */
export const MOOD_PER_WRECKED_ASSET = 10;

/**
 * How an army gets to a foreign province. Real lift, real limits: a helicopter
 * lift is quick and tiny, an armoured column is cheap and slow and needs a
 * border to roll over, and a carrier group can cross an ocean but takes its
 * time doing it.
 */
export interface GroundModeSpec {
	id: 'helicopter' | 'apc' | 'carrier';
	nameFa: string;
	/** Money per 1,000 soldiers lifted. */
	pricePer1000: number;
	/** Soldiers one lift may carry. */
	capacity: number;
	/** Money per tank lifted. */
	tankPrice: number;
	/** Map kilometres covered per second of real time. */
	speedKmPerSecond: number;
	/** Loading, arming and the crossing before it leaves. */
	handlingSeconds: number;
	/** Nothing arrives sooner than this, however short the hop. */
	minSeconds: number;
}

export const GROUND_MODES: GroundModeSpec[] = [
	{ id: 'helicopter', nameFa: 'هلیکوپتر', pricePer1000: 4_000_000, capacity: 2_500, tankPrice: 1_500_000, speedKmPerSecond: 8, handlingSeconds: 45, minSeconds: 180 },
	{ id: 'apc', nameFa: 'نفربر زرهی', pricePer1000: 1_500_000, capacity: 6_000, tankPrice: 800_000, speedKmPerSecond: 3.2, handlingSeconds: 60, minSeconds: 420 },
	{ id: 'carrier', nameFa: 'ناوگروه آبراهام لینکلن', pricePer1000: 600_000, capacity: 20_000, tankPrice: 400_000, speedKmPerSecond: 1.2, handlingSeconds: 120, minSeconds: 1_200 },
];

export const GROUND_MODE_BY_ID = new Map(GROUND_MODES.map((mode) => [mode.id, mode]));

/** A helicopter lift cannot refuel past this many kilometres. */
export const GROUND_HELICOPTER_RANGE_KM = 1_800;
/** An armoured column only rolls between countries that share a border. */
export const GROUND_MAX_LIFTS = 4;
