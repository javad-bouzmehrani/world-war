/**
 * The event catalogue, part three: the modern world — cyber attacks, dams,
 * constitutional crises, foreign money and people coming home.
 */

import { DEMOCRACY, HIGHLAND, answer, inSet, type EventTemplate } from './event-catalogue';

export const MODERN_EVENTS: EventTemplate[] = [
	{
		id: 'cyber-attack',
		kind: 'science',
		scope: 'country',
		weight: 3,
		severity: 2,
		cooldownDays: 40,
		match: (ctx) => ctx.profile.gdpPerCapita > 5_000,
		titleFa: 'حمله سایبری',
		bodyFa: (ctx) => `هکرها به شبکه‌های حیاتی ${ctx.countryNameFa} نفوذ کردند؛ سامانه‌ها از کار افتاد.`,
		effects: () => ({ assetsPct: 10, moneyPct: -0.5, happiness: -4 }),
		choices: () => [
			answer('harden', 'بازسازی و امنیت سایبری', 'تیم واکنش و رمزنگاری تازه برای زیرساخت.', 1, 'سامانه‌ها مقاوم شدند و حمله‌های بعدی شکست خورد.', { assetsPct: -10, standing: 2 }),
		],
	},
	{
		id: 'dam-collapse',
		kind: 'nature',
		scope: 'country',
		weight: 2,
		severity: 3,
		cooldownDays: 110,
		match: (ctx) => inSet(ctx.countryId, HIGHLAND),
		titleFa: 'شکستن سد',
		bodyFa: (ctx) => `سد قدیمی در ${ctx.countryNameFa} ترکید و آب روستاهای پایین‌دست را گرفت.`,
		effects: () => ({ assetsPct: 15, populationPct: -0.015, moneyPct: -0.4, happiness: -8 }),
		choices: () => [
			answer('rebuild', 'بازسازی سد و اسکان', 'سد تازه با استاندارد ایمنی و خانه برای آوارگان.', 1.2, 'سد تازه ساخته شد و سایه ترس از منطقه رفت.', { happiness: 5, standing: 2 }),
		],
	},
	{
		id: 'constitutional-crisis',
		kind: 'politics',
		scope: 'country',
		weight: 2,
		severity: 2,
		cooldownDays: 80,
		match: (ctx) => DEMOCRACY.has(ctx.profile.regime) && ctx.happiness < 52,
		titleFa: 'بحران قانون اساسی',
		bodyFa: (ctx) => `دولت و پارلمان ${ctx.countryNameFa} بر سر اختیارات به بن‌بست خوردند.`,
		effects: () => ({ happiness: -6, integrityPct: -4 }),
		choices: () => [
			answer('election', 'انتخابات زودهنگام', 'بازگشت به صندوق رأی برای پایان دادن به بن‌بست.', 1, 'مردم با رأی خود بحران را بستند و اعتماد برگشت.', { happiness: 6 }),
			{ id: 'court', labelFa: 'داوری دادگاه قانون اساسی', descFa: 'قضاوت نهاد بی‌طرف.', outcomeFa: 'دادگاه بحران را حل کرد و اعتبار نهادها بالا رفت.', effects: { standing: 2, happiness: -2 } },
		],
	},
	{
		id: 'foreign-investment',
		kind: 'economy',
		scope: 'country',
		weight: 3,
		severity: 1,
		cooldownDays: 35,
		match: (ctx) => ctx.profile.gdpPerCapita > 15_000 && !ctx.atWar,
		titleFa: 'سرمایه‌گذاری خارجی',
		bodyFa: (ctx) => `شرکت‌های خارجی برای سرمایه‌گذاری در ${ctx.countryNameFa} صف کشیدند.`,
		effects: () => ({ moneyPct: 2, happiness: 3 }),
		choices: () => [
			answer('open', 'درهای باز', 'تسهیل مجوز و مالیات کم برای جذب سرمایه.', 0.3, 'سرمایه آمد و کارخانه‌ها راه افتاد.', { moneyPct: 1.5, standing: 2 }),
			answer('conditions', 'با شرط انتقال فناوری', 'سرمایه بله، اما با آموزش نیروی داخلی.', 1, 'فناوری وارد شد و کارگران ماهر شدند.', { standing: 3, happiness: 2 }),
		],
	},
	{
		id: 'refugee-return',
		kind: 'society',
		scope: 'country',
		weight: 2,
		severity: 1,
		cooldownDays: 70,
		match: (ctx) => !ctx.atWar && ctx.happiness > 55,
		titleFa: 'بازگشت آوارگان',
		bodyFa: (ctx) => `آرامش در کشورهای همسایه باعث شد آوارگان به ${ctx.countryNameFa} برگردند.`,
		effects: () => ({ populationPct: 1, happiness: 3, moneyPct: -0.2 }),
		choices: () => [
			answer('reintegration', 'برنامه بازگشت', 'خانه، شغل و مدرسه برای بازگشتگان.', 0.8, 'بازگشتگان به زندگی عادی برگشتند.', { happiness: 3, moneyPct: 0.5 }),
		],
	},
];
