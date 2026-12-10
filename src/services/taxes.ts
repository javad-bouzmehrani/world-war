/**
 * The tax desk. A ruler picks what the collector takes and the country answers
 * with its mood, so the screen has to show both numbers before anything is
 * saved: what the treasury gains per day, and how many mood points the people
 * give up for it. Both come from the same arithmetic the daily tick runs.
 */
import { TAX_RATE_DEFAULT_CENTS, TAX_RATE_MAX_CENTS, TAX_UNHAPPINESS_PER_CENT } from '../config';
import type { PlayerRow } from '../db';
import { sanctionEffectsFor } from './diplomacy';
import { dailyTaxTake } from './economy';
import { economyState } from './market';
import { activeNews, newsEffectsFor } from './news';
import { happinessTarget } from './people';
import { capitalProfile } from './profiles';
import { lawBonus } from './statecraft';
import { NO_WAR_EFFECTS, warEffectsFor } from './war';

export interface TaxBracket {
	id: string;
	labelFa: string;
	fromCents: number;
	toCents: number;
	noteFa: string;
}

/** Where a rate sits in the ruler's book: the label the screen shows next to the slider. */
export const TAX_BRACKETS: readonly TaxBracket[] = [
	{ id: 'relief', labelFa: 'معافیت', fromCents: 0, toCents: 2, noteFa: 'نرخ پایه؛ رضایت دست‌نخورده می‌ماند' },
	{ id: 'light', labelFa: 'سبک', fromCents: 2, toCents: 15, noteFa: 'درآمد کم، نارضایتی کم' },
	{ id: 'balanced', labelFa: 'متعادل', fromCents: 15, toCents: 35, noteFa: 'ستون اصلی بودجه، بار قابل تحمل' },
	{ id: 'heavy', labelFa: 'سنگین', fromCents: 35, toCents: 60, noteFa: 'رضایت محسوس پایین می‌آید' },
	{ id: 'crushing', labelFa: 'کمرشکن', fromCents: 60, toCents: 100, noteFa: 'خطر اعتراض، فرار مردم و اعتصاب' },
];

export function bracketFor(cents: number): TaxBracket {
	const rate = Math.min(TAX_RATE_MAX_CENTS, Math.max(0, Math.round(cents)));
	for (let i = TAX_BRACKETS.length - 1; i >= 0; i--) {
		const bracket = TAX_BRACKETS[i] as TaxBracket;
		if (rate >= bracket.fromCents) return bracket;
	}
	return TAX_BRACKETS[0] as TaxBracket;
}

export interface TaxPreview {
	/** The rate the screen is asking about, in cents per head per day. */
	cents: number;
	/** The same number as the percent the slider shows. */
	ratePct: number;
	savedCents: number;
	maxCents: number;
	bracket: TaxBracket;
	brackets: readonly TaxBracket[];
	population: number;
	/** What the treasury takes per day at the saved rate and at this one. */
	taxPerDay: number;
	taxPerDayNow: number;
	deltaPerDay: number;
	/** The mood the people settle at under each rate, and the points given up. */
	moodNow: number;
	moodAfter: number;
	moodDrop: number;
	/** Mood points per extra cent, straight from the rule the tick uses. */
	moodPerCent: number;
}

/**
 * Everything the tax screen needs for one rate, without saving anything: the
 * daily take, the mood the people settle at, and the points lost against the
 * rate that is on the books today.
 */
export async function taxPreview(
	db: D1Database,
	player: PlayerRow,
	centsInput: number,
	now: number,
): Promise<TaxPreview> {
	const cents = Math.min(TAX_RATE_MAX_CENTS, Math.max(0, Math.round(centsInput)));
	const savedCents = Math.min(TAX_RATE_MAX_CENTS, Math.max(0, Math.round(player.tax_rate_cents)));
	const profile = await capitalProfile(db, player);
	const countryId = profile?.countryId ?? null;

	const peopleRow = countryId
		? await db
				.prepare('SELECT population, happiness FROM country_people WHERE country_id = ?')
				.bind(countryId)
				.first<{ population: number; happiness: number }>()
		: null;
	const population = peopleRow?.population ?? 0;
	const happiness = peopleRow?.happiness ?? null;

	const effectsTaxPct = profile?.effects.taxPct ?? 0;
	const news = newsEffectsFor(await activeNews(db, now), countryId);
	const sanctions = countryId ? await sanctionEffectsFor(db, countryId) : { taxPct: 0 };
	const war = countryId ? await warEffectsFor(db, countryId) : NO_WAR_EFFECTS;
	const laws = countryId ? await lawBonus(db, countryId) : { taxPct: 0 };
	const inflationBp = (await economyState(db)).inflation_bp;

	const take = (rate: number) =>
		profile
			? dailyTaxTake({
					population,
					cents: rate,
					happiness,
					effectsTaxPct,
					newsTaxPct: news.taxPct ?? 0,
					sanctionsTaxPct: sanctions.taxPct,
					warTaxPct: war.taxPct,
					lawsTaxPct: laws.taxPct,
				})
			: 0;

	const mood = (rate: number) =>
		profile ? happinessTarget({ profile, taxRateCents: rate, inflationBp, news }) : 0;

	const taxPerDay = take(cents);
	const taxPerDayNow = take(savedCents);
	const moodNow = mood(savedCents);
	const moodAfter = mood(cents);

	return {
		cents,
		ratePct: cents,
		savedCents,
		maxCents: TAX_RATE_MAX_CENTS,
		bracket: bracketFor(cents),
		brackets: TAX_BRACKETS,
		population,
		taxPerDay,
		taxPerDayNow,
		deltaPerDay: taxPerDay - taxPerDayNow,
		moodNow,
		moodAfter,
		moodDrop: moodNow - moodAfter,
		moodPerCent: TAX_UNHAPPINESS_PER_CENT,
	};
}

/** The rate the country was born with, for the "reset" button on the screen. */
export const DEFAULT_TAX_CENTS = TAX_RATE_DEFAULT_CENTS;
