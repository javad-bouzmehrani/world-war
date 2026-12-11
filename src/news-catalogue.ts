/**
 * The news desk: the events the world wakes up to, what they do to the economy
 * and how long they last. A template is only text, a scope and a set of effects;
 * the engine picks them by weight, scales them by severity and keeps them in
 * `news_events` until they expire.
 *
 * Effects are percentages on the same levers as the national traits, plus
 * `integrityPct` (immediate damage when the event starts) and `inflationBp`
 * (inflation the event adds while it is active).
 */

export interface NewsEffects {
	incomePct?: number;
	minePct?: number;
	taxPct?: number;
	upkeepPct?: number;
	missileCostPct?: number;
	defenseCostPct?: number;
	damagePct?: number;
	interceptPct?: number;
	integrityPct?: number;
	inflationBp?: number;
	/** Share of the population lost when the story is filed (negative = deaths or flight). */
	populationPct?: number;
	/** Price shock per commodity, in percent of its world quote. */
	commodityPct?: Record<string, number>;
	/** Mood of the people while the story runs. */
	happinessPct?: number;
}

export interface NewsTemplate {
	id: string;
	kind: 'energy' | 'war' | 'nature' | 'money' | 'politics' | 'tech';
	scope: 'world' | 'country';
	titleFa: string;
	bodyFa: string;
	weight: number;
	durationSeconds: number;
	effects: NewsEffects;
}

const HOUR = 3_600;

export const NEWS_TEMPLATES: NewsTemplate[] = [
	// ---- جهان ----
	{
		id: 'oil-shock',
		kind: 'energy',
		scope: 'world',
		titleFa: 'شوک نفتی',
		bodyFa: 'تنش در مسیرهای نفتی، قیمت نفت را بالا برد؛ معدن‌ها سود بیشتری می‌دهند و تورم بالا می‌رود.',
		weight: 8,
		durationSeconds: 12 * HOUR,
		effects: { minePct: 25, inflationBp: 150, commodityPct: { oil: 18, gas: 10 } },
	},
	{
		id: 'commodity-boom',
		kind: 'money',
		scope: 'world',
		titleFa: 'رونق مواد اولیه',
		bodyFa: 'کارخانه‌های جهان پر کار شده‌اند؛ مواد خام گران‌تر شده و درآمد معدن‌ها بالا رفته است.',
		weight: 7,
		durationSeconds: 10 * HOUR,
		effects: { minePct: 15, incomePct: 5, commodityPct: { gold: 12, 'rare-earth': 10, wheat: 6 } },
	},
	{
		id: 'global-recession',
		kind: 'money',
		scope: 'world',
		titleFa: 'رکود جهانی',
		bodyFa: 'تقاضای جهانی افتاده؛ درآمد همه کشورها کم شده و بازار تسلیحات هم کمی ارزان‌تر شده است.',
		weight: 7,
		durationSeconds: 14 * HOUR,
		effects: { incomePct: -20, missileCostPct: -5, commodityPct: { oil: -14, gas: -10, wheat: -8, 'rare-earth': -6, gold: 5 } },
	},
	{
		id: 'harvest-failure',
		kind: 'nature',
		scope: 'world',
		titleFa: 'خشکسالی گسترده',
		bodyFa: 'برداشت غلات در نیمکرهٔ جنوبی نصف شد؛ گندم گران شد و نان در کشورهای فقیر بالا رفت.',
		weight: 6,
		durationSeconds: 16 * HOUR,
		effects: { commodityPct: { wheat: 24 }, happinessPct: -3 },
	},
	{
		id: 'mine-strike',
		kind: 'energy',
		scope: 'world',
		titleFa: 'اعتصاب معادن',
		bodyFa: 'کارگران بزرگ‌ترین معادن جهان دست از کار کشیدند؛ طلا و عناصر کمیاب گران شدند و تولید افت کرد.',
		weight: 6,
		durationSeconds: 14 * HOUR,
		effects: { commodityPct: { gold: 16, 'rare-earth': 20 }, minePct: -12 },
	},
	{
		id: 'deep-freeze',
		kind: 'energy',
		scope: 'world',
		titleFa: 'سرمای بی‌سابقه',
		bodyFa: 'زمستان سخت مخازن گاز را خالی کرد؛ گاز و نفت چند برابر شد و تورم بالا رفت.',
		weight: 6,
		durationSeconds: 12 * HOUR,
		effects: { commodityPct: { gas: 26, oil: 8 }, inflationBp: 80 },
	},
	{
		id: 'chip-shortage',
		kind: 'tech',
		scope: 'world',
		titleFa: 'کمبود تراشه',
		bodyFa: 'کارخانه‌های تراشه عقب افتاده‌اند؛ موشک و پدافند گران‌تر تمام می‌شوند.',
		weight: 6,
		durationSeconds: 10 * HOUR,
		effects: { missileCostPct: 20, defenseCostPct: 15 },
	},
	{
		id: 'arms-race',
		kind: 'war',
		scope: 'world',
		titleFa: 'مسابقه تسلیحاتی',
		bodyFa: 'همه به خرید سلاح روی آورده‌اند؛ موشک گران شده و آسیب آن هم بیشتر شده است.',
		weight: 6,
		durationSeconds: 8 * HOUR,
		effects: { missileCostPct: 12, damagePct: 5 },
	},
	{
		id: 'sanctions-wave',
		kind: 'politics',
		scope: 'world',
		titleFa: 'موج تحریم بین‌المللی',
		bodyFa: 'شورای امنیت بسته تحریمی تازه‌ای بست؛ تجارت و مالیات همه کشورها ضربه خورد.',
		weight: 5,
		durationSeconds: 12 * HOUR,
		effects: { incomePct: -15, taxPct: -10 },
	},
	{
		id: 'drought',
		kind: 'nature',
		scope: 'world',
		titleFa: 'خشکسالی گسترده',
		bodyFa: 'خشکسالی در سه قاره، مالیات کشاورزی را کم کرد و قیمت‌ها را بالا برد.',
		weight: 6,
		durationSeconds: 18 * HOUR,
		effects: { taxPct: -15, inflationBp: 80 },
	},
	{
		id: 'pandemic',
		kind: 'nature',
		scope: 'world',
		titleFa: 'همه‌گیری جهانی',
		bodyFa: 'شیوع بیماری، کار و تجارت را کند کرد؛ مالیات کم شد و هزینه نگهداری ارتش بالا رفت.',
		weight: 4,
		durationSeconds: 24 * HOUR,
		effects: { taxPct: -20, upkeepPct: 10 },
	},
	{
		id: 'shipping-crisis',
		kind: 'war',
		scope: 'world',
		titleFa: 'بحران کشتیرانی',
		bodyFa: 'بیمه مسیرهای دریایی گران شد؛ صادرات و درآمد معدن‌ها افت کرد.',
		weight: 5,
		durationSeconds: 10 * HOUR,
		effects: { incomePct: -10, minePct: -10 },
	},
	{
		id: 'cyber-attack',
		kind: 'tech',
		scope: 'world',
		titleFa: 'حمله سایبری جهانی',
		bodyFa: 'یک باج‌افزار شبکه‌های بانکی را گرفت؛ پدافند کورتر شد و مالیات دیرتر وصول می‌شود.',
		weight: 5,
		durationSeconds: 6 * HOUR,
		effects: { interceptPct: -10, taxPct: -8 },
	},
	{
		id: 'energy-crisis',
		kind: 'energy',
		scope: 'world',
		titleFa: 'بحران انرژی',
		bodyFa: 'سوخت گران شد؛ نگهداری تانک و پدافند هزینه بیشتری دارد، ولی معدن‌ها از گرانی سود می‌برند.',
		weight: 5,
		durationSeconds: 12 * HOUR,
		effects: { upkeepPct: 20, minePct: 10 },
	},
	{
		id: 'aid-package',
		kind: 'politics',
		scope: 'world',
		titleFa: 'بسته کمک جهانی',
		bodyFa: 'صندوق بین‌المللی پول بسته کمکی باز کرد؛ درآمد و مالیات همه کشورها کمی بالا رفت.',
		weight: 4,
		durationSeconds: 12 * HOUR,
		effects: { incomePct: 10, taxPct: 8 },
	},
	{
		id: 'tribute-shock',
		kind: 'politics',
		scope: 'world',
		titleFa: 'شوک باج‌خواهی',
		bodyFa: 'یک قدرت بزرگ از همسایه‌اش باج سنگین گرفت؛ بازار تسلیحات سرد شد و تجارت راه افتاد.',
		weight: 3,
		durationSeconds: 12 * HOUR,
		effects: { damagePct: -8, incomePct: 8 },
	},

	// ---- کشورها ----
	{
		id: 'earthquake',
		kind: 'nature',
		scope: 'country',
		titleFa: 'زمین‌لرزه',
		bodyFa: 'زمین‌لرزه زیرساخت‌ها را ویران کرد؛ یکپارچگی کشور ضربه خورد و درآمدش افت کرد.',
		weight: 6,
		durationSeconds: 24 * HOUR,
		effects: { integrityPct: 12, incomePct: -20 },
	},
	{
		id: 'flood',
		kind: 'nature',
		scope: 'country',
		titleFa: 'سیل',
		bodyFa: 'سیل راه‌ها و زمین‌های کشاورزی را گرفت؛ مالیات این کشور کم شد.',
		weight: 6,
		durationSeconds: 18 * HOUR,
		effects: { integrityPct: 8, taxPct: -15 },
	},
	{
		id: 'strike',
		kind: 'politics',
		scope: 'country',
		titleFa: 'اعتصاب سراسری',
		bodyFa: 'کارگران دست از کار کشیدند؛ مالیات و درآمد این کشور به‌شدت افت کرد.',
		weight: 6,
		durationSeconds: 12 * HOUR,
		effects: { taxPct: -30, incomePct: -10 },
	},
	{
		id: 'foreign-investment',
		kind: 'money',
		scope: 'country',
		titleFa: 'سرمایه‌گذاری خارجی',
		bodyFa: 'شرکت‌های خارجی کارخانه ساختند؛ درآمد این کشور بالا رفت.',
		weight: 5,
		durationSeconds: 24 * HOUR,
		effects: { incomePct: 20 },
	},
	{
		id: 'border-incident',
		kind: 'war',
		scope: 'country',
		titleFa: 'حادثه مرزی',
		bodyFa: 'درگیری مرزی، چند پایگاه را آسیب زد و ارتش را آماده‌تر کرد.',
		weight: 5,
		durationSeconds: 12 * HOUR,
		effects: { integrityPct: 5, damagePct: 5 },
	},
	{
		id: 'insurgency',
		kind: 'war',
		scope: 'country',
		titleFa: 'شورش مسلحانه',
		bodyFa: 'شورش در استان‌های مرزی؛ کنترل کشور و وصول مالیات سخت شد.',
		weight: 4,
		durationSeconds: 18 * HOUR,
		effects: { integrityPct: 8, taxPct: -15, damagePct: -5 },
	},
	{
		id: 'corruption-scandal',
		kind: 'politics',
		scope: 'country',
		titleFa: 'رسوایی فساد',
		bodyFa: 'رسوایی مالی دولت را لرزاند؛ اعتماد سرمایه‌گذاران و مالیات کم شد.',
		weight: 4,
		durationSeconds: 24 * HOUR,
		effects: { taxPct: -12, incomePct: -8 },
	},
	{
		id: 'tech-boom',
		kind: 'tech',
		scope: 'country',
		titleFa: 'رونق فناوری',
		bodyFa: 'استارتاپ‌ها رشد کردند و خط تولید موشک ارزان‌تر شد.',
		weight: 4,
		durationSeconds: 18 * HOUR,
		effects: { incomePct: 15, missileCostPct: -8 },
	},
	{
		id: 'currency-crisis',
		kind: 'money',
		scope: 'country',
		titleFa: 'بحران ارزی',
		bodyFa: 'پول ملی سقوط کرد؛ واردات گران شد و درآمد واقعی این کشور کم شد.',
		weight: 4,
		durationSeconds: 24 * HOUR,
		effects: { missileCostPct: 15, defenseCostPct: 12, incomePct: -10 },
	},
	{
		id: 'harvest',
		kind: 'money',
		scope: 'country',
		titleFa: 'برداشت خوب',
		bodyFa: 'محصول فراوان شد؛ مالیات این کشور بالا رفت.',
		weight: 5,
		durationSeconds: 18 * HOUR,
		effects: { taxPct: 12 },
	},
	{
		id: 'arms-deal',
		kind: 'war',
		scope: 'country',
		titleFa: 'قرارداد تسلیحاتی',
		bodyFa: 'یک قرارداد بزرگ تسلیحاتی بسته شد؛ پدافند ارزان‌تر و دقیق‌تر شد.',
		weight: 4,
		durationSeconds: 18 * HOUR,
		effects: { defenseCostPct: -12, interceptPct: 6 },
	},
	{
		id: 'war-economy',
		kind: 'war',
		scope: 'country',
		titleFa: 'اقتصاد جنگ',
		bodyFa: 'سقوط یک کشور، بازار را به هم زد؛ تقاضای سلاح بالا رفت و تنش در منطقه بیشتر شد.',
		weight: 0,
		durationSeconds: 6 * HOUR,
		effects: { missileCostPct: 10, damagePct: 5 },
	},
	{
		id: 'heatwave',
		kind: 'nature',
		scope: 'country',
		titleFa: 'گرمای بی‌سابقه',
		bodyFa: 'گرمای شدید برق و سوخت را گران کرد و کار را کند کرد.',
		weight: 4,
		durationSeconds: 12 * HOUR,
		effects: { taxPct: -10, upkeepPct: 10 },
	},
	// ---- داخلی: زندگی مردم ----
	{
		id: 'protest-wave',
		kind: 'politics',
		scope: 'country',
		titleFa: 'اعتراض‌های خیابانی',
		bodyFa: 'اعتراض‌ها شهرها را بست؛ مردم از دولت ناراضی‌تر شدند و کار و مالیات خوابید.',
		weight: 7,
		durationSeconds: 10 * HOUR,
		effects: { taxPct: -10, incomePct: -5, happinessPct: -8 },
	},
	{
		id: 'epidemic',
		kind: 'nature',
		scope: 'country',
		titleFa: 'همه‌گیری بیماری',
		bodyFa: 'بیماری در چند استان پخش شد؛ بیمارستان‌ها پر شدند و خانواده‌ها عزادار.',
		weight: 5,
		durationSeconds: 18 * HOUR,
		effects: { populationPct: -0.3, happinessPct: -6, taxPct: -5 },
	},
	{
		id: 'food-riot',
		kind: 'politics',
		scope: 'country',
		titleFa: 'شورش بر سر نان',
		bodyFa: 'گرانی نان به آشوب کشید؛ انبارها غارت شد و نظم شهرها به هم خورد.',
		weight: 6,
		durationSeconds: 8 * HOUR,
		effects: { incomePct: -15, taxPct: -8, happinessPct: -12, integrityPct: 2 },
	},
	{
		id: 'exodus',
		kind: 'politics',
		scope: 'country',
		titleFa: 'مهاجرت دسته‌جمعی',
		bodyFa: 'جوان‌ها برای کار و امنیت رفتند؛ کشور نیروی کار و مالیات‌دهنده از دست داد.',
		weight: 5,
		durationSeconds: 24 * HOUR,
		effects: { populationPct: -1.2, taxPct: -8, happinessPct: -3 },
	},
	{
		id: 'conscription',
		kind: 'war',
		scope: 'country',
		titleFa: 'فراخوان عمومی',
		bodyFa: 'دولت نیرو گرفت؛ سربازگیری ارزان شد اما خانواده‌ها از جنگ خسته‌تر شدند.',
		weight: 5,
		durationSeconds: 14 * HOUR,
		effects: { defenseCostPct: -15, incomePct: -5, happinessPct: -5 },
	},
	{
		id: 'relief-program',
		kind: 'money',
		scope: 'country',
		titleFa: 'بسته حمایتی',
		bodyFa: 'دولت یارانه و خدمات عمومی را گسترش داد؛ مردم نفس راحتی کشیدند.',
		weight: 5,
		durationSeconds: 16 * HOUR,
		effects: { happinessPct: 10, taxPct: -5 },
	},
	{
		id: 'mass-casualties',
		kind: 'war',
		scope: 'country',
		titleFa: 'خون‌باران',
		bodyFa: 'یک حمله سنگین شهرها را گرفت؛ صدها خانواده داغ‌دار شدند و کشور در بهت فرو رفت.',
		weight: 0,
		durationSeconds: 20 * HOUR,
		effects: { happinessPct: -15, taxPct: -6 },
	},
];

const TEMPLATES_BY_ID = new Map(NEWS_TEMPLATES.map((template) => [template.id, template]));

export function findTemplate(templateId: string): NewsTemplate | undefined {
	return TEMPLATES_BY_ID.get(templateId);
}

/** Templates for one scope, weighted by how often the world should see them. */
export function templatesFor(scope: 'world' | 'country'): NewsTemplate[] {
	return NEWS_TEMPLATES.filter((template) => template.scope === scope);
}

/** Scales every number of an effect set, for a severity of 1, 2 or 3. */
export function scaleEffects(effects: NewsEffects, scale: number): NewsEffects {
	const scaled: NewsEffects = {};
	for (const [key, value] of Object.entries(effects)) {
		if (key === 'commodityPct') {
			const shocks: Record<string, number> = {};
			for (const [commodityId, pct] of Object.entries(value as Record<string, number>)) {
				shocks[commodityId] = Math.round(pct * scale * 10) / 10;
			}
			scaled.commodityPct = shocks;
			continue;
		}
		const numeric = value as number;
		if (key === 'inflationBp') {
			scaled.inflationBp = Math.round(numeric * scale);
			continue;
		}
		scaled[key as Exclude<keyof NewsEffects, 'commodityPct'>] = Math.round(numeric * scale * 10) / 10;
	}
	return scaled;
}
