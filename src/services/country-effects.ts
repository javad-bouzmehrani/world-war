/**
 * Turns a country's trait ids into one effect sheet, and applies those effects to
 * the base numbers of the game. Pure functions only: the same inputs always give
 * the same numbers, which is what makes the balance testable.
 */

import { findTrait, type CountryTrait, type TraitEffectKey, type TraitEffects } from '../country-traits';

export type Effects = Record<TraitEffectKey, number>;

export const NEUTRAL_EFFECTS: Effects = {
	incomePct: 0,
	taxPct: 0,
	damagePct: 0,
	interceptPct: 0,
	armorPct: 0,
	missileCostPct: 0,
	defenseCostPct: 0,
	cooldownPct: 0,
	regenPct: 0,
	offlineCapPct: 0,
	captureResistPct: 0,
	startMoneyPct: 0,
};

/** Sums the two traits of a country; unknown ids are ignored. */
export function effectsFromTraits(traits: readonly CountryTrait[]): Effects {
	const effects: Effects = { ...NEUTRAL_EFFECTS };
	for (const trait of traits) {
		for (const [key, value] of Object.entries(trait.effects) as [TraitEffectKey, number][]) {
			effects[key] += value;
		}
	}
	return effects;
}

export function effectsFromTraitIds(traitIds: readonly string[]): Effects {
	return effectsFromTraits(
		traitIds.map((id) => findTrait(id)).filter((trait): trait is CountryTrait => Boolean(trait)),
	);
}

/** `1000` and `12` give `1120`; negative percentages work the same way. */
export function applyPct(base: number, pct: number): number {
	return Math.round(base * (1 + pct / 100));
}

/**
 * A resistant country is captured before its integrity reaches zero: the
 * threshold is the share of its bar that still counts as "standing".
 */
export function captureThreshold(maxIntegrity: number, effects: Effects): number {
	return Math.round((maxIntegrity * effects.captureResistPct) / 100);
}

export function mergeIntoTraitEffects(base: TraitEffects, extra: TraitEffects): TraitEffects {
	const merged: TraitEffects = { ...base };
	for (const [key, value] of Object.entries(extra) as [TraitEffectKey, number][]) {
		merged[key] = (merged[key] ?? 0) + value;
	}
	return merged;
}
