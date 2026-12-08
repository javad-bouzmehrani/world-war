/**
 * The event catalogue, part one: nature and health. Every template carries the
 * real-world condition that makes it possible — a fault line, a monsoon climate,
 * a densely populated country — so events are not random noise.
 *
 * Effects are blunt and readable: `populationPct` is a share of the nation dead
 * (negative) or newcomers (positive), `moneyPct` a share of the treasury,
 * `assetsPct` health points off every piece of infrastructure (negative repairs
 * it), `integrityPct` damage to the country's defences.
 */

export type EventKind = 'nature' | 'health' | 'politics' | 'economy' | 'society' | 'science';
export type EventScope = 'world' | 'country';

export interface EventEffects {
	/** Mood of the people, in points. */
	happiness?: number;
	/** Share of the population, in per cent. */
	populationPct?: number;
	/** Share of the country's treasury, in per cent. */
	moneyPct?: number;
	/** Flat dollars. */
	money?: number;
	/** World standing, in points. */
	standing?: number;
	/** Damage to the country's defences, in per cent of the maximum. */
	integrityPct?: number;
	/** Health points taken off every asset; negative repairs them. */
	assetsPct?: number;
	/** Inflation points added to the world price level. */
	inflationBp?: number;
}

export interface EventChoice {
	id: string;
	labelFa: string;
	descFa: string;
	/** Price in dollars, or a share of the treasury, or both. */
	cost?: number;
	costPct?: number;
	effects?: EventEffects;
	outcomeFa: string;
}

export interface EventContext {
	countryId: string;
	countryNameFa: string;
	profile: {
		climate: string;
		regime: string;
		region: string;
		gdpPerCapita: number;
		areaKm2: number;
		traitIds: string[];
	};
	population: number;
	happiness: number;
	money: number;
	ownerId: string | null;
	atWar: boolean;
	/** 1..12, UTC. */
	month: number;
	inflationBp: number;
	provinces: number;
}

export interface EventTemplate {
	id: string;
	kind: EventKind;
	scope: EventScope;
	weight: number;
	severity: 1 | 2 | 3;
	/** Days before this exact event may hit the same country again. */
	cooldownDays: number;
	/** The real-world condition that opens the door. */
	match: (ctx: EventContext) => boolean;
	titleFa: string;
	bodyFa: (ctx: EventContext) => string;
	effects: (ctx: EventContext) => EventEffects;
	choices: (ctx: EventContext) => EventChoice[];
}

export const FAULT = new Set([
	'iran', 'iraq', 'turkey', 'greece', 'italy', 'japan', 'china', 'india', 'pakistan', 'afghanistan',
	'mexico', 'indonesia', 'azerbaijan', 'israel', 'north-korea', 'south-korea',
]);
export const FLOOD = new Set([
	'iran', 'iraq', 'india', 'pakistan', 'china', 'indonesia', 'malaysia', 'thailand', 'vietnam',
	'nigeria', 'brazil', 'germany', 'egypt', 'united-kingdom', 'south-korea',
]);
export const FOREST = new Set(['canada', 'united-states', 'russia', 'brazil', 'australia', 'greece', 'spain', 'italy', 'turkey', 'germany', 'poland', 'ukraine']);
export const VOLCANIC = new Set(['japan', 'indonesia', 'italy', 'greece', 'russia', 'united-states', 'mexico']);
export const TSUNAMI = new Set(['japan', 'indonesia', 'australia', 'united-states', 'china', 'south-korea', 'mexico', 'canada', 'russia']);
export const HIGHLAND = new Set(['iran', 'turkey', 'afghanistan', 'pakistan', 'india', 'china', 'italy', 'greece', 'azerbaijan', 'north-korea', 'mexico']);
export const OIL = new Set(['iran', 'iraq', 'saudi-arabia', 'kuwait', 'uae', 'qatar', 'oman', 'russia', 'nigeria', 'azerbaijan', 'united-states', 'canada', 'mexico', 'brazil', 'argentina', 'indonesia', 'malaysia']);
export const DEMOCRACY = new Set(['federal-democracy', 'constitutional-monarchy', 'federal-monarchy', 'federal-republic', 'parliamentary-democracy']);
export const AUTOCRACY = new Set(['absolute-monarchy', 'theocracy', 'single-party', 'military-junta', 'authoritarian']);
export const SOUTHERN = new Set(['australia', 'south-africa', 'argentina', 'brazil', 'indonesia']);

export const inSet = (countryId: string, set: Set<string>) => set.has(countryId);

export function isSummer(ctx: EventContext): boolean {
	const season = SOUTHERN.has(ctx.countryId) ? [12, 1, 2] : [6, 7, 8];
	return season.includes(ctx.month);
}

export function isWinter(ctx: EventContext): boolean {
	const season = SOUTHERN.has(ctx.countryId) ? [6, 7, 8] : [12, 1, 2];
	return season.includes(ctx.month);
}

export const isDry = (ctx: EventContext) =>
	['arid', 'desert', 'mediterranean', 'subtropical'].includes(ctx.profile.climate);

/** Answer helper: a paid response with the consequence it buys. */
export const answer = (
	id: string,
	labelFa: string,
	descFa: string,
	costPct: number,
	outcomeFa: string,
	effects: EventEffects,
): EventChoice => ({ id, labelFa, descFa, costPct, outcomeFa, effects });

export const NATURE_HEALTH_EVENTS: EventTemplate[] = [
	{
		id: 'earthquake',
		kind: 'nature',
		scope: 'country',
		weight: 6,
		severity: 3,
		cooldownDays: 45,
		match: (ctx) => inSet(ctx.countryId, FAULT),
		titleFa: 'زلزله‌ای سنگین',
		bodyFa: (ctx) => `زمین‌لرزه‌ای بزرگ در ${ctx.countryNameFa} شهرها و زیرساخت را لرزاند؛ هزاران خانه ویران شد.`,
		effects: () => ({ assetsPct: 35, populationPct: -0.05, happiness: -12, integrityPct: -6 }),
		choices: () => [
			answer('relief', 'امداد فوری و بازسازی', 'کمک‌رسانی و بازسازی زیرساخت با هزینه دولت.', 1.5, 'امداد سریع جان بازمانده‌ها را نجات داد و مردم احساس پشتیبانی کردند.', { happiness: 8, standing: 3, assetsPct: -10 }),
			{ id: 'local', labelFa: 'واگذاری به استان‌ها', descFa: 'استان‌ها با امکانات خودشان جمع می‌کنند.', outcomeFa: 'کمک دیر رسید؛ مردم از دولت دلخور شدند.', effects: { happiness: -3 } },
		],
	},
	{
		id: 'flood',
		kind: 'nature',
		scope: 'country',
		weight: 5,
		severity: 2,
		cooldownDays: 35,
		match: (ctx) => inSet(ctx.countryId, FLOOD),
		titleFa: 'سیل ویرانگر',
		bodyFa: (ctx) => `باران‌های سیل‌آسا در ${ctx.countryNameFa} جاده‌ها و کشتزارها را زیر آب برد.`,
		effects: () => ({ assetsPct: 20, populationPct: -0.02, moneyPct: -0.8, happiness: -8 }),
		choices: () => [
			answer('levees', 'سد و سیل‌بند', 'ساخت سیل‌بند دائمی تا این اتفاق تکرار نشود.', 2.5, 'سیل‌بند ساخته شد و خسارت کمتر شد.', { assetsPct: -20, happiness: 5 }),
			answer('aid', 'بسته جبران خسارت', 'پرداخت خسارت به مردم سیل‌زده.', 0.6, 'خسارت‌ها جبران شد و مردم آرام شدند.', { happiness: 4 }),
		],
	},
	{
		id: 'drought',
		kind: 'nature',
		scope: 'country',
		weight: 4,
		severity: 2,
		cooldownDays: 40,
		match: (ctx) => isDry(ctx) || ['australia', 'egypt', 'iraq'].includes(ctx.countryId),
		titleFa: 'خشکسالی',
		bodyFa: (ctx) => `کم‌آبی شدید در ${ctx.countryNameFa} محصول را کاهش داد و غذای مردم گران شد.`,
		effects: () => ({ moneyPct: -1.2, happiness: -8, populationPct: -0.01 }),
		choices: () => [
			answer('desalination', 'شیرین‌کردن آب دریا', 'سرمایه‌گذاری روی آب‌شیرین‌کن تا خشکسالی مدیریت شود.', 2.5, 'آب شیرین شد و کشاورزی جان گرفت.', { happiness: 6, moneyPct: 0.5 }),
			answer('food-import', 'واردات غذا', 'خرید غذا برای بازار داخلی.', 1, 'قحطی مهار شد اما هزینه سنگین بود.', { happiness: 4 }),
		],
	},
	{
		id: 'heatwave',
		kind: 'nature',
		scope: 'country',
		weight: 4,
		severity: 2,
		cooldownDays: 25,
		match: (ctx) => isSummer(ctx) && ['desert', 'arid', 'tropical', 'subtropical'].includes(ctx.profile.climate),
		titleFa: 'گرمای کشنده',
		bodyFa: (ctx) => `موج گرما در ${ctx.countryNameFa} شبکه برق را فرسود؛ سالمندان و بیماران آسیب دیدند.`,
		effects: () => ({ populationPct: -0.02, happiness: -9, assetsPct: 10 }),
		choices: () => [
			answer('cooling', 'مراکز خنک‌سازی', 'سالن‌های عمومی خنک و توزیع آب.', 0.8, 'مردم از مراکز خنک استفاده کردند و مرگ‌ها کمتر شد.', { happiness: 6 }),
		],
	},
	{
		id: 'wildfire',
		kind: 'nature',
		scope: 'country',
		weight: 4,
		severity: 2,
		cooldownDays: 30,
		match: (ctx) => inSet(ctx.countryId, FOREST) && isSummer(ctx),
		titleFa: 'آتش‌سوزی جنگل‌ها',
		bodyFa: (ctx) => `آتش در جنگل‌های ${ctx.countryNameFa} هزاران هکتار را سوزاند.`,
		effects: () => ({ assetsPct: 18, populationPct: -0.01, moneyPct: -0.6, happiness: -6 }),
		choices: () => [
			answer('firefighters', 'آتش‌نشانی و بالگرد', 'بسیج نیروی آتش‌نشانی و بالگرد آب‌پاش.', 1.2, 'آتش مهار شد و جنگل‌های باقی‌مانده نجات یافت.', { assetsPct: -12, happiness: 4 }),
		],
	},
	{
		id: 'volcanic-eruption',
		kind: 'nature',
		scope: 'country',
		weight: 2,
		severity: 3,
		cooldownDays: 90,
		match: (ctx) => inSet(ctx.countryId, VOLCANIC),
		titleFa: 'فوران آتشفشان',
		bodyFa: (ctx) => `آتشفشان در ${ctx.countryNameFa} فوران کرد؛ خاکستر پروازها را بست.`,
		effects: () => ({ assetsPct: 25, populationPct: -0.01, happiness: -8, moneyPct: -0.5 }),
		choices: () => [
			answer('evacuate', 'تخلیه منطقه', 'اسکان موقت روستاهای اطراف آتشفشان.', 1, 'تخلیه به‌موقع انجام شد و تلفات جانی نداشت.', { happiness: 6, standing: 2 }),
		],
	},
	{
		id: 'tsunami',
		kind: 'nature',
		scope: 'country',
		weight: 2,
		severity: 3,
		cooldownDays: 90,
		match: (ctx) => inSet(ctx.countryId, TSUNAMI),
		titleFa: 'سونامی',
		bodyFa: (ctx) => `موج سونامی به سواحل ${ctx.countryNameFa} زد؛ بندرها آسیب دیدند.`,
		effects: () => ({ assetsPct: 30, populationPct: -0.03, integrityPct: -4, happiness: -10 }),
		choices: () => [
			answer('warning', 'سامانه هشدار سونامی', 'نصب رادار و بلندگوهای هشدار در سواحل.', 2, 'هشدار به‌موقع رسید و تلفات کم شد.', { standing: 4, happiness: 5, assetsPct: -10 }),
		],
	},
	{
		id: 'blizzard',
		kind: 'nature',
		scope: 'country',
		weight: 3,
		severity: 1,
		cooldownDays: 30,
		match: (ctx) => isWinter(ctx) && ['cold', 'temperate'].includes(ctx.profile.climate),
		titleFa: 'کولاک سنگین',
		bodyFa: (ctx) => `برف و کولاک راه‌های ${ctx.countryNameFa} را بست و برق قطع شد.`,
		effects: () => ({ assetsPct: 12, moneyPct: -0.5, happiness: -5 }),
		choices: () => [
			answer('services', 'خدمات اضطراری', 'باز کردن جاده‌ها و توزیع سوخت گرمایش.', 0.6, 'راه‌ها باز شد و مردم زمستان را گذراندند.', { happiness: 4 }),
		],
	},
	{
		id: 'landslide',
		kind: 'nature',
		scope: 'country',
		weight: 3,
		severity: 1,
		cooldownDays: 30,
		match: (ctx) => inSet(ctx.countryId, HIGHLAND),
		titleFa: 'رانش زمین',
		bodyFa: (ctx) => `رانش زمین در کوهستان‌های ${ctx.countryNameFa} جاده‌ها و روستاها را دفن کرد.`,
		effects: () => ({ assetsPct: 10, populationPct: -0.005, moneyPct: -0.3, happiness: -4 }),
		choices: () => [
			answer('roads', 'بازسازی جاده‌ها', 'پاکسازی و ایمن‌سازی مسیرهای کوهستانی.', 0.7, 'جاده‌ها باز شد و روستاها به زندگی برگشتند.', { happiness: 3 }),
		],
	},
	{
		id: 'virus-outbreak',
		kind: 'health',
		scope: 'country',
		weight: 5,
		severity: 2,
		cooldownDays: 60,
		match: (ctx) => ctx.population > 15_000_000,
		titleFa: 'شیوع ویروس',
		bodyFa: (ctx) => `ویروسی واگیر در ${ctx.countryNameFa} شایع شد؛ بیمارستان‌ها پر شدند و بازارها خلوت.`,
		effects: () => ({ populationPct: -0.02, happiness: -8, moneyPct: -0.8 }),
		choices: () => [
			answer('vaccine', 'ساخت پادزهر و واکسن', 'سرمایه‌گذاری روی آزمایشگاه؛ بعد از ساخت، واکسن را به کشورهای درگیر هم می‌فروشی.', 6, 'واکسن ساخته شد و به کشورهای همسایه فروش رفت؛ کشور از این بحران سود هم کرد.', { moneyPct: 10, happiness: 7, standing: 4 }),
			answer('quarantine', 'قرنطینه سراسری', 'بستن شهرها و توقف موقت کسب‌وکارها.', 1.5, 'قرنطینه شیوع را کند کرد اما اقتصاد ضربه خورد.', { happiness: 3, moneyPct: -0.3 }),
			{ id: 'none', labelFa: 'بی‌تفاوتی', descFa: 'بیمارستان‌ها خودشان بسازند.', outcomeFa: 'ویروس بی‌مانع چرخید و اعتماد مردم ریخت.', effects: { happiness: -4, populationPct: -0.01 } },
		],
	},
	{
		id: 'cholera',
		kind: 'health',
		scope: 'country',
		weight: 4,
		severity: 2,
		cooldownDays: 60,
		match: (ctx) => ctx.profile.gdpPerCapita < 6_000,
		titleFa: 'وبای آب آلوده',
		bodyFa: (ctx) => `منابع آب ${ctx.countryNameFa} آلوده شد و وبا در محله‌های فقیرنشین گسترش یافت.`,
		effects: () => ({ populationPct: -0.02, happiness: -9, moneyPct: -0.6 }),
		choices: () => [
			answer('water', 'آب سالم و شبکه فاضلاب', 'ساخت تصفیه‌خانه و لوله‌کشی آب سالم.', 2, 'آب سالم به محله‌ها رسید و بیماری مهار شد.', { happiness: 6, standing: 3 }),
		],
	},
	{
		id: 'antibiotic-resistance',
		kind: 'health',
		scope: 'country',
		weight: 2,
		severity: 1,
		cooldownDays: 90,
		match: (ctx) => ctx.profile.gdpPerCapita > 20_000,
		titleFa: 'مقاومت آنتی‌بیوتیکی',
		bodyFa: (ctx) => `باکتری‌های مقاوم در بیمارستان‌های ${ctx.countryNameFa} درمان‌های رایج را بی‌اثر کردند.`,
		effects: () => ({ populationPct: -0.005, moneyPct: -0.4, happiness: -4 }),
		choices: () => [
			answer('research', 'پژوهش دارویی', 'سرمایه‌گذاری روی آنتی‌بیوتیک‌های نسل جدید.', 1.5, 'داروی تازه ساخته شد و اعتبار علمی کشور بالا رفت.', { standing: 3, happiness: 3 }),
		],
	},
	{
		id: 'pandemic-wave',
		kind: 'health',
		scope: 'world',
		weight: 3,
		severity: 3,
		cooldownDays: 120,
		match: () => true,
		titleFa: 'همه‌گیری جهانی',
		bodyFa: (ctx) => `سازمان جهانی بهداشت همه‌گیری اعلام کرد؛ ${ctx.countryNameFa} هم درگیر شد.`,
		effects: () => ({ populationPct: -0.015, happiness: -7, moneyPct: -0.7, inflationBp: 60 }),
		choices: () => [
			answer('vaccine', 'تولید انبوه واکسن', 'خط تولید واکسن راه بینداز و به کشورهای دیگر بفروش.', 7, 'واکسن ملی به ده‌ها کشور صادر شد؛ اعتبار و سود بزرگی به همراه داشت.', { moneyPct: 12, happiness: 6, standing: 5 }),
			answer('lockdown', 'محدودیت‌های سخت', 'تعطیلی و قرنطینه تا فروکش کردن موج.', 2, 'موج شکست اما اقتصاد آسیب دید.', { happiness: 2 }),
		],
	},
];
