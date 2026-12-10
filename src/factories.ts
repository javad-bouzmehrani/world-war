/**
 * The twenty kinds of factory a country can run. A batch is the smallest piece
 * of work: it eats a fixed amount of one or two raw materials and produces a
 * fixed amount of one good. A factory's dial is how many batches a day it runs,
 * so a player who sets ten batches of the petrol refinery burns 100 barrels of
 * oil and gets 1,000 litres of petrol back.
 */

import { FACTORY_BUILD_COST } from './config';

export interface RecipeLine {
	commodity: string;
	units: number;
}

export interface FactoryType {
	id: string;
	nameFa: string;
	/** One line for the panel: what goes in and what comes out. */
	summaryFa: string;
	inputs: RecipeLine[];
	output: RecipeLine;
	/** How far the daily dial turns at most for one factory. */
	maxBatchesPerDay: number;
	/**
	 * What this line costs to build. A second raw material means another feed
	 * line and tanks to hold it, and a bigger daily dial means bigger vessels,
	 * so the price follows the recipe instead of being one flat number.
	 */
	price: number;
}

type FactoryRecipe = Omit<FactoryType, 'price'>;

/**
 * Build cost from the recipe: a base for the shed and the machinery, a share for
 * every extra raw material that needs its own feed line, and a share for the size
 * of the daily dial. Rounded to a clean hundred thousand.
 */
export function factoryPrice(recipe: FactoryRecipe): number {
	const feeds = 1 + Math.max(0, recipe.inputs.length - 1) * 0.45;
	const size = recipe.maxBatchesPerDay / 20;
	const raw = FACTORY_BUILD_COST * feeds * (0.75 + 0.25 * size);
	return Math.round(raw / 100_000) * 100_000;
}

const FACTORY_RECIPES: FactoryRecipe[] = [
	{
		id: 'refinery_petrol',
		nameFa: 'پالایشگاه بنزین',
		summaryFa: 'نفت خام را به بنزین تبدیل می‌کند.',
		inputs: [{ commodity: 'oil', units: 10 }],
		output: { commodity: 'petrol', units: 100 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'refinery_diesel',
		nameFa: 'پالایشگاه گازوئیل',
		summaryFa: 'از نفت خام گازوئیل می‌سازد.',
		inputs: [{ commodity: 'oil', units: 12 }],
		output: { commodity: 'diesel', units: 110 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'petrochemical',
		nameFa: 'پتروشیمی',
		summaryFa: 'با نفت و گاز پلاستیک می‌سازد.',
		inputs: [
			{ commodity: 'oil', units: 8 },
			{ commodity: 'gas', units: 4 },
		],
		output: { commodity: 'plastic', units: 45 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'fertiliser',
		nameFa: 'کارخانه کود شیمیایی',
		summaryFa: 'گاز طبیعی را به کود کشاورزی تبدیل می‌کند.',
		inputs: [{ commodity: 'gas', units: 12 }],
		output: { commodity: 'fertiliser', units: 55 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'steel',
		nameFa: 'ذوب‌آهن',
		summaryFa: 'سنگ‌آهن و زغال را به فولاد تبدیل می‌کند.',
		inputs: [
			{ commodity: 'ore', units: 20 },
			{ commodity: 'coal', units: 8 },
		],
		output: { commodity: 'steel', units: 30 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'aluminium',
		nameFa: 'کارخانه آلومینیوم',
		summaryFa: 'با سنگ‌آهن و گاز آلومینیوم می‌سازد.',
		inputs: [
			{ commodity: 'ore', units: 16 },
			{ commodity: 'gas', units: 6 },
		],
		output: { commodity: 'aluminium', units: 22 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'cement',
		nameFa: 'کارخانه سیمان',
		summaryFa: 'سنگ و زغال را به سیمان تبدیل می‌کند.',
		inputs: [
			{ commodity: 'ore', units: 14 },
			{ commodity: 'coal', units: 5 },
		],
		output: { commodity: 'cement', units: 60 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'glass',
		nameFa: 'شیشه‌سازی',
		summaryFa: 'سیلیس و گاز را به شیشه تبدیل می‌کند.',
		inputs: [
			{ commodity: 'silica', units: 12 },
			{ commodity: 'gas', units: 4 },
		],
		output: { commodity: 'glass', units: 40 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'textile',
		nameFa: 'کارخانه نساجی',
		summaryFa: 'پنبه را به پارچه تبدیل می‌کند.',
		inputs: [{ commodity: 'cotton', units: 10 }],
		output: { commodity: 'cloth', units: 45 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'paper',
		nameFa: 'کارخانه کاغذ',
		summaryFa: 'چوب را به کاغذ تبدیل می‌کند.',
		inputs: [{ commodity: 'timber', units: 12 }],
		output: { commodity: 'paper', units: 40 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'flour',
		nameFa: 'آسیاب آرد',
		summaryFa: 'گندم را آرد می‌کند.',
		inputs: [{ commodity: 'wheat', units: 20 }],
		output: { commodity: 'flour', units: 80 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'machinery',
		nameFa: 'کارخانه ماشین‌سازی',
		summaryFa: 'با فولاد و پلاستیک ماشین‌آلات می‌سازد.',
		inputs: [
			{ commodity: 'steel', units: 12 },
			{ commodity: 'plastic', units: 3 },
		],
		output: { commodity: 'machinery', units: 10 },
		maxBatchesPerDay: 12,
	},
	{
		id: 'electronics',
		nameFa: 'کارخانه الکترونیک',
		summaryFa: 'با سیلیس و پلاستیک قطعه الکترونیک می‌سازد.',
		inputs: [
			{ commodity: 'silica', units: 8 },
			{ commodity: 'plastic', units: 4 },
		],
		output: { commodity: 'electronics', units: 12 },
		maxBatchesPerDay: 12,
	},
	{
		id: 'explosives',
		nameFa: 'کارخانه مواد منفجره',
		summaryFa: 'با کود و نفت مواد منفجره می‌سازد.',
		inputs: [
			{ commodity: 'fertiliser', units: 6 },
			{ commodity: 'oil', units: 4 },
		],
		output: { commodity: 'explosives', units: 20 },
		maxBatchesPerDay: 12,
	},
	{
		id: 'ammo',
		nameFa: 'کارخانه مهمات',
		summaryFa: 'با مواد منفجره و فولاد مهمات می‌سازد.',
		inputs: [
			{ commodity: 'explosives', units: 8 },
			{ commodity: 'steel', units: 6 },
		],
		output: { commodity: 'ammo', units: 40 },
		maxBatchesPerDay: 12,
	},
	{
		id: 'tyres',
		nameFa: 'کارخانه لاستیک',
		summaryFa: 'پلاستیک را به لاستیک تبدیل می‌کند.',
		inputs: [{ commodity: 'plastic', units: 10 }],
		output: { commodity: 'tyres', units: 25 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'gold_refinery',
		nameFa: 'کارگاه شمش طلا',
		summaryFa: 'طلا و زغال را به شمش طلا تبدیل می‌کند.',
		inputs: [
			{ commodity: 'gold', units: 5 },
			{ commodity: 'coal', units: 3 },
		],
		output: { commodity: 'gold_bar', units: 4 },
		maxBatchesPerDay: 10,
	},
	{
		id: 'chemicals',
		nameFa: 'کارخانه مواد شیمیایی',
		summaryFa: 'با نفت و گاز مواد شیمیایی می‌سازد.',
		inputs: [
			{ commodity: 'oil', units: 6 },
			{ commodity: 'gas', units: 3 },
		],
		output: { commodity: 'chemicals', units: 30 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'vehicles',
		nameFa: 'کارخانه خودروسازی',
		summaryFa: 'با فولاد و ماشین‌آلات خودرو می‌سازد.',
		inputs: [
			{ commodity: 'steel', units: 15 },
			{ commodity: 'machinery', units: 4 },
		],
		output: { commodity: 'vehicles', units: 5 },
		maxBatchesPerDay: 8,
	},
	{
		id: 'aircraft',
		nameFa: 'کارخانه هواپیماسازی',
		summaryFa: 'با آلومینیوم و الکترونیک هواپیما می‌سازد.',
		inputs: [
			{ commodity: 'aluminium', units: 12 },
			{ commodity: 'electronics', units: 4 },
		],
		output: { commodity: 'aircraft', units: 3 },
		maxBatchesPerDay: 6,
	},
	{
		id: 'feed',
		nameFa: 'کارخانه خوراک دام',
		summaryFa: 'جو و گندم را به خوراک دام تبدیل می‌کند.',
		inputs: [
			{ commodity: 'barley', units: 16 },
			{ commodity: 'wheat', units: 8 },
		],
		output: { commodity: 'feed', units: 60 },
		maxBatchesPerDay: 20,
	},
	{
		id: 'malt',
		nameFa: 'مالت‌خانه',
		summaryFa: 'جو را با گاز خشک می‌کند و مالت می‌سازد.',
		inputs: [
			{ commodity: 'barley', units: 24 },
			{ commodity: 'gas', units: 6 },
		],
		output: { commodity: 'malt', units: 70 },
		maxBatchesPerDay: 20,
	},
];

export const FACTORY_TYPES: FactoryType[] = FACTORY_RECIPES.map((recipe) => ({
	...recipe,
	price: factoryPrice(recipe),
}));

export const FACTORY_TYPE_BY_ID = new Map(FACTORY_TYPES.map((type) => [type.id, type]));

/** What the cheapest line costs: the floor the panel quotes before a type is picked. */
export const CHEAPEST_FACTORY_PRICE = FACTORY_TYPES.reduce((min, type) => Math.min(min, type.price), Infinity);

export function factoryTypeOf(id: string): FactoryType | undefined {
	return FACTORY_TYPE_BY_ID.get(id);
}

/** Raw materials the factories work with, and the goods they make. */
export const FACTORY_COMMODITIES: { id: string; nameFa: string; basePrice: number }[] = [
	{ id: 'ore', nameFa: 'سنگ‌آهن', basePrice: 60 },
	{ id: 'coal', nameFa: 'زغال‌سنگ', basePrice: 45 },
	{ id: 'silica', nameFa: 'سیلیس', basePrice: 40 },
	{ id: 'cotton', nameFa: 'پنبه', basePrice: 70 },
	{ id: 'timber', nameFa: 'چوب', basePrice: 55 },
	{ id: 'petrol', nameFa: 'بنزین', basePrice: 100 },
	{ id: 'diesel', nameFa: 'گازوئیل', basePrice: 90 },
	{ id: 'plastic', nameFa: 'پلاستیک', basePrice: 140 },
	{ id: 'fertiliser', nameFa: 'کود شیمیایی', basePrice: 120 },
	{ id: 'steel', nameFa: 'فولاد', basePrice: 260 },
	{ id: 'aluminium', nameFa: 'آلومینیوم', basePrice: 300 },
	{ id: 'cement', nameFa: 'سیمان', basePrice: 80 },
	{ id: 'glass', nameFa: 'شیشه', basePrice: 150 },
	{ id: 'cloth', nameFa: 'پارچه', basePrice: 220 },
	{ id: 'paper', nameFa: 'کاغذ', basePrice: 180 },
	{ id: 'flour', nameFa: 'آرد', basePrice: 90 },
	{ id: 'machinery', nameFa: 'ماشین‌آلات', basePrice: 900 },
	{ id: 'electronics', nameFa: 'قطعات الکترونیک', basePrice: 1_200 },
	{ id: 'explosives', nameFa: 'مواد منفجره', basePrice: 400 },
	{ id: 'ammo', nameFa: 'مهمات', basePrice: 600 },
	{ id: 'tyres', nameFa: 'لاستیک', basePrice: 350 },
	{ id: 'gold_bar', nameFa: 'شمش طلا', basePrice: 8_200 },
	{ id: 'chemicals', nameFa: 'مواد شیمیایی', basePrice: 320 },
	{ id: 'feed', nameFa: 'خوراک دام', basePrice: 520 },
	{ id: 'malt', nameFa: 'مالت', basePrice: 700 },
	{ id: 'vehicles', nameFa: 'خودرو', basePrice: 3_000 },
	{ id: 'aircraft', nameFa: 'هواپیما', basePrice: 12_000 },
];

/** What a factory of this type eats per day at a given dial. */
export function dailyInputs(type: FactoryType, batches: number): RecipeLine[] {
	return type.inputs.map((line) => ({ commodity: line.commodity, units: line.units * batches }));
}

export function dailyOutput(type: FactoryType, batches: number): RecipeLine {
	return { commodity: type.output.commodity, units: type.output.units * batches };
}
