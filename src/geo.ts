import { baseCountryId } from './country-ids';
import { GLOBE_COUNTRIES } from './ui/globe-data';

/**
 * Where a country really is. The outlines the globe draws are the same ones
 * used here, so a factory built at a random spot always lands inside the
 * border a player sees, never in the sea or the neighbour's land.
 */

export interface GeoPoint {
	lat: number;
	lon: number;
}

/** Degrees a new site keeps from the ones already standing, so nothing stacks. */
const MIN_GAP_DEGREES = 0.55;
const ROUND = 1000;

/** Even-odd ray cast on one flat [lon, lat, ...] ring. */
export function inRing(lon: number, lat: number, ring: readonly number[]): boolean {
	let inside = false;
	const points = ring.length / 2;
	for (let i = 0, j = points - 1; i < points; j = i++) {
		const xi = ring[i * 2];
		const yi = ring[i * 2 + 1];
		const xj = ring[j * 2];
		const yj = ring[j * 2 + 1];
		if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

/**
 * The middle of a country, taken from the outline the globe draws. A room keys
 * its countries as `48213.iran` while the coordinate sheet lists the base ids,
 * so this is what keeps an army's route from going missing there.
 */
export function countryCenter(countryId: string): GeoPoint | null {
	const rings = GLOBE_COUNTRIES[baseCountryId(countryId)] ?? [];
	let best: { span: number; lon: number; lat: number } | null = null;
	for (const ring of rings) {
		let minLon = Infinity;
		let maxLon = -Infinity;
		let minLat = Infinity;
		let maxLat = -Infinity;
		for (let i = 0; i < ring.length; i += 2) {
			minLon = Math.min(minLon, ring[i]);
			maxLon = Math.max(maxLon, ring[i]);
			minLat = Math.min(minLat, ring[i + 1]);
			maxLat = Math.max(maxLat, ring[i + 1]);
		}
		const span = (maxLon - minLon) * (maxLat - minLat);
		if (!best || span > best.span) {
			best = {
				span,
				lon: Math.round(((minLon + maxLon) / 2) * ROUND) / ROUND,
				lat: Math.round(((minLat + maxLat) / 2) * ROUND) / ROUND,
			};
		}
	}
	return best ? { lat: best.lat, lon: best.lon } : null;
}

/** True when the point falls inside any part of the country, islands included. */
export function insideCountry(countryId: string, lon: number, lat: number): boolean {
	return (GLOBE_COUNTRIES[baseCountryId(countryId)] ?? []).some((ring) => inRing(lon, lat, ring));
}

/**
 * A random point inside the country's border, kept clear of the points passed
 * in `avoid`. When the country is too crowded to find a gap, the last inside
 * point found is returned rather than nothing: a stacked site still works.
 */
export function randomPointInCountry(
	countryId: string,
	avoid: readonly GeoPoint[] = [],
	random: () => number = Math.random,
): GeoPoint | null {
	const rings = GLOBE_COUNTRIES[baseCountryId(countryId)] ?? [];
	if (rings.length === 0) return null;
	let fallback: GeoPoint | null = null;

	for (let attempt = 0; attempt < 40 && !fallback; attempt++) {
		const ring = rings[Math.floor(random() * rings.length)];
		let minLon = Infinity;
		let maxLon = -Infinity;
		let minLat = Infinity;
		let maxLat = -Infinity;
		for (let i = 0; i < ring.length; i += 2) {
			minLon = Math.min(minLon, ring[i]);
			maxLon = Math.max(maxLon, ring[i]);
			minLat = Math.min(minLat, ring[i + 1]);
			maxLat = Math.max(maxLat, ring[i + 1]);
		}
		for (let probe = 0; probe < 60; probe++) {
			const lon = minLon + random() * (maxLon - minLon);
			const lat = minLat + random() * (maxLat - minLat);
			if (!inRing(lon, lat, ring)) continue;
			const exact = { lat, lon };
			const rounded = { lat: Math.round(lat * ROUND) / ROUND, lon: Math.round(lon * ROUND) / ROUND };
			// Rounding can nudge a point over a thin strip of coast, so the
			// rounded figure is only kept when it still falls inside the ring.
			const point = inRing(rounded.lon, rounded.lat, ring) ? rounded : exact;
			const clear = avoid.every((taken) => Math.hypot(taken.lon - point.lon, taken.lat - point.lat) > MIN_GAP_DEGREES);
			if (clear) return point;
			fallback = fallback ?? point;
		}
	}
	return fallback;
}
