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
 * A country also collects tax from its people: the square root of population
 * times the square root of GDP per head, so a huge poor country does not dwarf a
 * small rich one. Iran (89M, $4.5k) earns about $3.2M a day this way.
 */
export const TAX_INCOME_COEFFICIENT = 5;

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
