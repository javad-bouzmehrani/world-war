import { ASSET_HEALTH_MAX } from '../config';
import { ASSET_KINDS, ASSET_LABELS, type AssetKind } from './asset-kinds';

/**
 * What a country's own centres do for it. Every site kind is a service: dark
 * power plants and dry water works pull the mood down hard, refineries turn
 * crude into stored oil, factories run the production lines, universities make
 * research possible, and a working port or airport is the only way cargo and
 * armies leave the country by sea or by air.
 */

/** What one healthy centre pays its country every day, in dollars. */
const INCOME_PER_DAY: Record<AssetKind, number> = {
	capital: 900_000,
	port: 750_000,
	refinery: 1_400_000,
	'power-plant': 650_000,
	airport: 700_000,
	factory: 850_000,
	hospital: 320_000,
	university: 280_000,
	water: 240_000,
	telecom: 420_000,
	rail: 330_000,
	dam: 210_000,
	barracks: 170_000,
	// A silo is a hole in the ground with a lid: it pays nothing.
	silo: 0,
};

/**
 * Mood points the country loses when a service is completely dark. The power
 * plant's share of the bill is already charged by the war effects, so it is
 * left out here on purpose and never counted twice.
 */
const MOOD_AT_ZERO: Partial<Record<AssetKind, number>> = {
	water: 16,
	hospital: 14,
	telecom: 9,
	university: 8,
	rail: 7,
	airport: 6,
	capital: 8,
	dam: 5,
};

/** The worst a country can feel about its own services, in mood points. */
export const SERVICE_MOOD_FLOOR = -60;

export interface SiteStanding {
	kind: AssetKind;
	nameFa: string;
	count: number;
	/** Share of this kind still standing, 0–100; 0 when the country has none. */
	healthPct: number;
}

export interface SiteServices {
	/** Share of each kind still standing, 0–1; 0 when the country has none. */
	share: Record<AssetKind, number>;
	/** What the country is left with, kind by kind, for the desk to show. */
	standing: SiteStanding[];
	/** Mood points these services add to the country's target, always ≤ 0. */
	happiness: number;
	/** Dollars the standing centres bring in every day. */
	incomePerDay: number;
	/** Share of oil and gas that can be refined and stored, 0–1. */
	oil: number;
	/** Share of the production lines that can run, 0–1. */
	goods: number;
	/** Share of the research programme that can progress, 0–1. */
	research: number;
	/** A port is standing: cargo and armies can sail. */
	sea: boolean;
	/** An airport is standing: cargo can fly. */
	air: boolean;
}

function emptyShare(): Record<AssetKind, number> {
	const share = {} as Record<AssetKind, number>;
	for (const kind of ASSET_KINDS) share[kind] = 0;
	return share;
}

/** What a set of sites does for its country. Pure: same sites, same sheet. */
export function servicesOf(sites: { kind: AssetKind; health: number }[]): SiteServices {
	const count = emptyShare();
	const health = emptyShare();
	for (const site of sites) {
		count[site.kind] += 1;
		health[site.kind] += Math.max(0, Math.min(ASSET_HEALTH_MAX, site.health));
	}

	const share = emptyShare();
	const standing: SiteStanding[] = ASSET_KINDS.map((kind) => {
		share[kind] = count[kind] > 0 ? health[kind] / (count[kind] * ASSET_HEALTH_MAX) : 0;
		return {
			kind,
			nameFa: ASSET_LABELS[kind],
			count: count[kind],
			healthPct: Math.round(share[kind] * 100),
		};
	});

	const incomePerDay = sites.reduce(
		(sum, site) => sum + (INCOME_PER_DAY[site.kind] * Math.max(0, site.health)) / ASSET_HEALTH_MAX,
		0,
	);
	const mood = Object.entries(MOOD_AT_ZERO).reduce(
		(sum, [kind, points]) => sum + (points ?? 0) * (1 - share[kind as AssetKind]),
		0,
	);

	return {
		share,
		standing,
		happiness: mood > 0 ? Math.max(SERVICE_MOOD_FLOOR, -Math.round(mood)) : 0,
		incomePerDay: Math.round(incomePerDay),
		oil: share.refinery,
		goods: share.factory,
		research: share.university,
		sea: sites.some((site) => site.kind === 'port' && site.health > 0),
		air: sites.some((site) => site.kind === 'airport' && site.health > 0),
	};
}

/** A country with no sites at all: nothing works, which is what it deserves. */
export function servicesCollapsed(): SiteServices {
	return servicesOf([]);
}

/** The site sheet of one country, read from the war map. */
export async function servicesFor(db: D1Database, countryId: string): Promise<SiteServices> {
	const { results } = await db
		.prepare('SELECT kind, health FROM country_assets WHERE country_id = ?')
		.bind(countryId)
		.all<{ kind: AssetKind; health: number }>();
	return servicesOf(results);
}

/** One line for a headline: "برق ۸۲٪، آب ۴۱٪…". */
export function servicesSummary(services: SiteServices): string {
	const broken = services.standing
		.filter((entry) => entry.count > 0 && entry.healthPct < 50)
		.sort((a, b) => a.healthPct - b.healthPct)
		.slice(0, 3)
		.map((entry) => `${entry.nameFa} ${entry.healthPct}٪`);
	return broken.length > 0 ? broken.join('، ') : 'همهٔ خدمات برقرار';
}
