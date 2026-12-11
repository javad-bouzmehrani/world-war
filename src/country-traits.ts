/**
 * The national traits: every country gets exactly two of them, each one a real
 * advantage written in the country's own flavour. Effects are plain percentages
 * so the balance is auditable: `traitPower()` turns an effect set into points
 * (see TRAIT_POWER_WEIGHTS in config.ts), and every trait is tuned to the same
 * budget. A weaker lever (a discount, a shorter cooldown) pays less per point of
 * percentage than a direct one, so no country starts ahead.
 */

import { TRAIT_POWER_WEIGHTS } from './config';
import { baseCountryId } from './country-ids';

export type TraitEffectKey =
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
	| 'startMoneyPct';

export type TraitEffects = Partial<Record<TraitEffectKey, number>>;

export interface CountryTrait {
	id: string;
	nameFa: string;
	descFa: string;
	effects: TraitEffects;
}

export const TRAITS: CountryTrait[] = [
	// ---- خاورمیانه ----
	{
		id: 'persian-missiles',
		nameFa: 'توان موشکی',
		descFa: 'موشک‌های بالستیک ساخت داخل، آسیب بیشتری می‌زنند.',
		effects: { damagePct: 12 },
	},
	{
		id: 'strait-control',
		nameFa: 'تسلط بر تنگه',
		descFa: 'کنترل تنگه هرمز: درآمد ترانزیت و مالیات بیشتر.',
		effects: { incomePct: 6, taxPct: 6 },
	},
	{
		id: 'mesopotamia-oil',
		nameFa: 'نفت بین‌النهرین',
		descFa: 'چاه‌های نفت جنوب، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'two-rivers',
		nameFa: 'کشاورزی دجله و فرات',
		descFa: 'زمین حاصلخیز میان دو رود، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'nato-umbrella',
		nameFa: 'چتر پدافندی ناتو',
		descFa: 'شبکه رادار و پدافند مشترک، رهگیری بیشتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'east-west-bridge',
		nameFa: 'پل شرق و غرب',
		descFa: 'کریدور ترانزیت آسیا و اروپا، درآمد و مالیات.',
		effects: { incomePct: 6, taxPct: 6 },
	},
	{
		id: 'largest-oil',
		nameFa: 'بزرگ‌ترین ذخایر نفت',
		descFa: 'ذخایر عظیم و تولید ارزان، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'arms-market',
		nameFa: 'بازار تسلیحات',
		descFa: 'قراردادهای بزرگ خرید، پدافند ارزان‌تر.',
		effects: { defenseCostPct: -17 },
	},
	{
		id: 'gulf-hub',
		nameFa: 'مرکز تجارت خلیج',
		descFa: 'بندر و منطقه آزاد، درآمد و مالیات ترانزیت.',
		effects: { incomePct: 6, taxPct: 6 },
	},
	{
		id: 'layered-defense',
		nameFa: 'پدافند لایه‌ای',
		descFa: 'چند لایه رهگیر، ظرفیت پدافند بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'gas-giant',
		nameFa: 'غول گاز',
		descFa: 'میدان گازی بزرگ، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'sovereign-fund',
		nameFa: 'صندوق ثروت ملی',
		descFa: 'ذخیره ارزی بزرگ: پول شروع بیشتر و درآمد مضاعف.',
		effects: { incomePct: 8, startMoneyPct: 8 },
	},
	{
		id: 'navy-patrol',
		nameFa: 'گشت دریایی',
		descFa: 'ناوگان کوچک ولی آماده، رهگیری بیشتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'free-ports',
		nameFa: 'بندرهای آزاد',
		descFa: 'مسیرهای تجاری قدیمی، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'oil-reserves',
		nameFa: 'ذخایر نفت',
		descFa: 'صادرات نفت، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'heavy-armor',
		nameFa: 'زره سنگین',
		descFa: 'تانک‌های سنگین‌تر، جذب آسیب بیشتر.',
		effects: { armorPct: 12 },
	},
	{
		id: 'suez-tolls',
		nameFa: 'عوارض سوئز',
		descFa: 'درآمد ثابت کانال سوئز، مستقل از جنگ.',
		effects: { incomePct: 12 },
	},
	{
		id: 'population-mobilization',
		nameFa: 'بسیج جمعیت',
		descFa: 'جمعیت انبوه، پایه مالیاتی گسترده.',
		effects: { taxPct: 12 },
	},

	// ---- اروپا و اوراسیا ----
	{
		id: 'nuclear-deterrence',
		nameFa: 'بازدارندگی هسته‌ای',
		descFa: 'زرادخانه بزرگ، آسیب موشکی بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'strategic-depth',
		nameFa: 'عمق استراتژیک',
		descFa: 'وسعت بی‌پایان: ذخیره درآمد آفلاین بیشتر.',
		effects: { offlineCapPct: 24 },
	},
	{
		id: 'panzer-engineering',
		nameFa: 'مهندسی زره‌پوش',
		descFa: 'کیفیت ساخت، زره تانک بالاتر.',
		effects: { armorPct: 12 },
	},
	{
		id: 'export-machine',
		nameFa: 'ماشین صادرات',
		descFa: 'صنعت صادراتی، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'force-de-frappe',
		nameFa: 'نیروی ضربت',
		descFa: 'موشک‌های دقیق، آسیب بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'diplomatic-influence',
		nameFa: 'نفوذ دیپلماتیک',
		descFa: 'شبکه دیپلماتیک قدیمی، سرمایه شروع بیشتر.',
		effects: { startMoneyPct: 24 },
	},
	{
		id: 'mediterranean-trade',
		nameFa: 'تجارت مدیترانه',
		descFa: 'بندرهای پرترافیک، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'coastal-defense',
		nameFa: 'پدافند ساحلی',
		descFa: 'ساحل طولانی و رادار ساحلی، رهگیری بیشتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'intelligence-service',
		nameFa: 'سرویس اطلاعاتی',
		descFa: 'اطلاعات دقیق، فاصله حمله‌ها کوتاه‌تر.',
		effects: { cooldownPct: -17 },
	},
	{
		id: 'london-finance',
		nameFa: 'مرکز مالی',
		descFa: 'بازار سرمایه، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'tourism-economy',
		nameFa: 'اقتصاد گردشگری',
		descFa: 'گردشگر فراوان، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'naval-tradition',
		nameFa: 'سنت دریایی',
		descFa: 'ناوگان قدیمی، زره و مقاومت بیشتر تانک‌ها.',
		effects: { armorPct: 12 },
	},
	{
		id: 'aegean-shield',
		nameFa: 'سپر اژه',
		descFa: 'جزایر مسلح، رهگیری بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'merchant-fleet',
		nameFa: 'ناوگان تجاری',
		descFa: 'بزرگ‌ترین ناوگان جهان، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'eastern-fortress',
		nameFa: 'استحکامات شرقی',
		descFa: 'سنگرهای مرزی، تصرف کشور سخت‌تر.',
		effects: { captureResistPct: 12 },
	},
	{
		id: 'rapid-mobilization',
		nameFa: 'بسیج سریع',
		descFa: 'ارتش منظم، فاصله حمله‌ها کوتاه‌تر.',
		effects: { cooldownPct: -17 },
	},
	{
		id: 'grain-belt',
		nameFa: 'غلات',
		descFa: 'انبار غله اروپا، درآمد و مالیات.',
		effects: { incomePct: 6, taxPct: 6 },
	},
	{
		id: 'resilient-reconstruction',
		nameFa: 'بازسازی مقاوم',
		descFa: 'سرعت بازسازی زیرساخت، بازیابی integrity بالاتر.',
		effects: { regenPct: 15 },
	},
	{
		id: 'energy-pipeline',
		nameFa: 'خط لوله انرژی',
		descFa: 'صادرات نفت و گاز، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'drone-warfare',
		nameFa: 'پهپاد',
		descFa: 'پهپادهای ارزان و دقیق، آسیب بالاتر.',
		effects: { damagePct: 12 },
	},

	// ---- آمریکا ----
	{
		id: 'power-projection',
		nameFa: 'قدرت تصرف',
		descFa: 'ناوگان و بمب‌افکن جهانی، آسیب بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'tech-economy',
		nameFa: 'اقتصاد فناوری',
		descFa: 'بزرگ‌ترین اقتصاد جهان، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'resource-wealth',
		nameFa: 'ثروت منابع',
		descFa: 'نفت، جنگل و معدن، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'vast-frontier',
		nameFa: 'وسعت بی‌کران',
		descFa: 'ذخیره درآمد آفلاین بیشتر در سرزمین پهناور.',
		effects: { offlineCapPct: 24 },
	},
	{
		id: 'manufacturing-base',
		nameFa: 'تولید انبوه',
		descFa: 'کارخانه‌های بزرگ، خرید پدافند ارزان‌تر.',
		effects: { defenseCostPct: -17 },
	},
	{
		id: 'remittances',
		nameFa: 'حوالجات',
		descFa: 'پول کارگران مهاجر، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'agro-export',
		nameFa: 'صادرات کشاورزی',
		descFa: 'سویا و قهوه، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'amazon-depth',
		nameFa: 'عمق آمازون',
		descFa: 'جنگل غیرقابل نفوذ، تصرف سخت‌تر.',
		effects: { captureResistPct: 12 },
	},
	{
		id: 'pampas-farming',
		nameFa: 'کشاورزی پامپا',
		descFa: 'دشت حاصلخیز، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'cavalry-corps',
		nameFa: 'سپاه سواره',
		descFa: 'سنت زرهی، جذب آسیب تانک بالاتر.',
		effects: { armorPct: 12 },
	},

	// ---- آسیا و اقیانوسیه ----
	{
		id: 'industrial-scale',
		nameFa: 'صنعت در مقیاس',
		descFa: 'کارخانه‌های عظیم، پدافند ارزان‌تر.',
		effects: { defenseCostPct: -17 },
	},
	{
		id: 'mass-mobilization',
		nameFa: 'بسیج توده‌ای',
		descFa: 'بزرگ‌ترین جمعیت، پایه مالیاتی گسترده.',
		effects: { taxPct: 12 },
	},
	{
		id: 'precision-missiles',
		nameFa: 'دقت ساخت',
		descFa: 'صنعت دقیق، موشک ارزان‌تر.',
		effects: { missileCostPct: -17 },
	},
	{
		id: 'island-defense',
		nameFa: 'پدافند جزیره‌ای',
		descFa: 'شبکه رهگیر متراکم، رهگیری بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'electronics-export',
		nameFa: 'صادرات الکترونیک',
		descFa: 'چیپ و گوشی، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'citizen-army',
		nameFa: 'ارتش شهروندی',
		descFa: 'خدمت اجباری، جذب آسیب تانک بالاتر.',
		effects: { armorPct: 12 },
	},
	{
		id: 'artillery-doctrine',
		nameFa: 'دکترین توپخانه',
		descFa: 'آتش انبوه، آسیب موشکی بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'siege-economy',
		nameFa: 'اقتصاد محاصره',
		descFa: 'مقاومت در برابر فشار، تصرف و بازیابی سخت‌تر.',
		effects: { captureResistPct: 6, regenPct: 7 },
	},
	{
		id: 'it-services',
		nameFa: 'خدمات نرم‌افزاری',
		descFa: 'صادرات خدمات، درآمد روزانه بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'strategic-autonomy',
		nameFa: 'خودمختاری نظامی',
		descFa: 'تولید داخلی موشک، آسیب بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'missile-program',
		nameFa: 'برنامه موشکی',
		descFa: 'موشک‌های میان‌برد، آسیب بالاتر.',
		effects: { damagePct: 12 },
	},
	{
		id: 'irrigation-network',
		nameFa: 'شبکه آبیاری',
		descFa: 'کانال‌های آبیاری، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'mountain-guerilla',
		nameFa: 'جنگ کوهستانی',
		descFa: 'دره‌های صعب‌العبور، تصرف سخت‌تر.',
		effects: { captureResistPct: 12 },
	},
	{
		id: 'border-trade',
		nameFa: 'تجارت مرزی',
		descFa: 'بازارهای مرزی، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'mineral-exports',
		nameFa: 'صادرات معدنی',
		descFa: 'سنگ آهن و زغال، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'continental-distance',
		nameFa: 'فاصله قاره‌ای',
		descFa: 'دوری از همه، ذخیره آفلاین بیشتر.',
		effects: { offlineCapPct: 24 },
	},
	{
		id: 'archipelago-navy',
		nameFa: 'دریای مجمع‌الجزایر',
		descFa: 'هزاران جزیره، رهگیری بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'island-resources',
		nameFa: 'منابع جزایر',
		descFa: 'معدن و نخل، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'malacca-strait',
		nameFa: 'تنگه مالاکا',
		descFa: 'گلوگاه تجارت آسیا، درآمد و مالیات.',
		effects: { incomePct: 6, taxPct: 6 },
	},
	{
		id: 'palm-oil',
		nameFa: 'روغن نخل',
		descFa: 'مزارع گسترده، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'jungle-warfare',
		nameFa: 'جنگ جنگلی',
		descFa: 'تونل و جنگل، جذب آسیب بالاتر.',
		effects: { armorPct: 12 },
	},
	{
		id: 'export-manufacturing',
		nameFa: 'تولید صادراتی',
		descFa: 'کارخانه‌های ارزان، موشک ارزان‌تر.',
		effects: { missileCostPct: -17 },
	},
	{
		id: 'tourism-hub',
		nameFa: 'قطب گردشگری',
		descFa: 'گردشگری انبوه، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'border-defense',
		nameFa: 'پدافند مرزی',
		descFa: 'رادارهای مرزی، رهگیری بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'financial-center',
		nameFa: 'بانکداری جهانی',
		descFa: 'بانکداری جهانی، سرمایه شروع بیشتر.',
		effects: { startMoneyPct: 24 },
	},
	{
		id: 'smart-defense',
		nameFa: 'پدافند هوشمند',
		descFa: 'سامانه‌های خودکار، موشک ارزان‌تر.',
		effects: { missileCostPct: -17 },
	},

	// ---- آفریقا ----
	{
		id: 'mineral-wealth',
		nameFa: 'ثروت معدنی',
		descFa: 'طلا و پلاتین، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'diverse-industry',
		nameFa: 'صنعت متنوع',
		descFa: 'پتروشیمی و خودرو، پدافند ارزان‌تر.',
		effects: { defenseCostPct: -17 },
	},
	{
		id: 'oil-boom',
		nameFa: 'رونق نفت',
		descFa: 'نفت دلتای نیجر، درآمد بالا.',
		effects: { incomePct: 12 },
	},
	{
		id: 'young-population',
		nameFa: 'جمعیت جوان',
		descFa: 'نیروی کار فراوان، مالیات پایدار.',
		effects: { taxPct: 12 },
	},
	{
		id: 'iron-shield',
		nameFa: 'سپر آهنین',
		descFa: 'شبکه رهگیر چندلایه، رهگیری بالاتر.',
		effects: { interceptPct: 12 },
	},
	{
		id: 'defense-tech',
		nameFa: 'فناوری نظامی',
		descFa: 'صنعت دفاعی پیشرفته، حمله‌های پرشتاب‌تر.',
		effects: { cooldownPct: -17 },
	},
];

const TRAITS_BY_ID = new Map(TRAITS.map((trait) => [trait.id, trait]));

/** Exactly two traits per country; the pair is what makes each sheet distinct. */
export const COUNTRY_TRAITS: Readonly<Record<string, readonly [string, string]>> = {
	iran: ['persian-missiles', 'strait-control'],
	iraq: ['mesopotamia-oil', 'two-rivers'],
	turkey: ['nato-umbrella', 'east-west-bridge'],
	'saudi-arabia': ['largest-oil', 'arms-market'],
	uae: ['gulf-hub', 'layered-defense'],
	qatar: ['gas-giant', 'sovereign-fund'],
	oman: ['navy-patrol', 'free-ports'],
	kuwait: ['oil-reserves', 'heavy-armor'],
	egypt: ['suez-tolls', 'population-mobilization'],
	russia: ['nuclear-deterrence', 'strategic-depth'],
	germany: ['panzer-engineering', 'export-machine'],
	france: ['force-de-frappe', 'diplomatic-influence'],
	italy: ['mediterranean-trade', 'coastal-defense'],
	'united-kingdom': ['intelligence-service', 'london-finance'],
	spain: ['tourism-economy', 'naval-tradition'],
	greece: ['aegean-shield', 'merchant-fleet'],
	poland: ['eastern-fortress', 'rapid-mobilization'],
	ukraine: ['grain-belt', 'resilient-reconstruction'],
	'united-states': ['power-projection', 'tech-economy'],
	canada: ['resource-wealth', 'vast-frontier'],
	mexico: ['manufacturing-base', 'remittances'],
	brazil: ['agro-export', 'amazon-depth'],
	argentina: ['pampas-farming', 'cavalry-corps'],
	china: ['industrial-scale', 'mass-mobilization'],
	japan: ['precision-missiles', 'island-defense'],
	'south-korea': ['electronics-export', 'citizen-army'],
	'north-korea': ['artillery-doctrine', 'siege-economy'],
	india: ['it-services', 'strategic-autonomy'],
	pakistan: ['missile-program', 'irrigation-network'],
	afghanistan: ['mountain-guerilla', 'border-trade'],
	australia: ['mineral-exports', 'continental-distance'],
	indonesia: ['archipelago-navy', 'island-resources'],
	malaysia: ['malacca-strait', 'palm-oil'],
	vietnam: ['jungle-warfare', 'export-manufacturing'],
	thailand: ['tourism-hub', 'border-defense'],
	singapore: ['financial-center', 'smart-defense'],
	'south-africa': ['mineral-wealth', 'diverse-industry'],
	nigeria: ['oil-boom', 'young-population'],
	israel: ['iron-shield', 'defense-tech'],
	azerbaijan: ['energy-pipeline', 'drone-warfare'],
};

export function findTrait(traitId: string): CountryTrait | undefined {
	return TRAITS_BY_ID.get(traitId);
}

/** The trait ids a country is seeded with, from the code catalogue. */
export function countryTraitIds(countryId: string): string[] {
	return [...(COUNTRY_TRAITS[baseCountryId(countryId)] ?? [])];
}

/** The two traits of a country, or an empty list for a country without a profile. */
export function traitsOf(countryId: string): CountryTrait[] {
	const pair = COUNTRY_TRAITS[baseCountryId(countryId)];
	if (!pair) return [];
	return pair.map((id) => TRAITS_BY_ID.get(id)).filter((trait): trait is CountryTrait => Boolean(trait));
}

/**
 * Value of a trait in points: each percentage point of a direct lever is worth
 * one point; discounts and cooldowns are worth less, offline storage half, and a
 * one-off cash bonus is scaled down because it never compounds.
 */
export function traitPower(trait: CountryTrait): number {
	let total = 0;
	for (const [key, value] of Object.entries(trait.effects) as [TraitEffectKey, number][]) {
		total += Math.abs(value) * TRAIT_POWER_WEIGHTS[key];
	}
	return Math.round(total * 100) / 100;
}
