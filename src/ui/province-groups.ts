/**
 * Big provinces for a fast game. The map is cut, not named: each country is sliced
 * along straight lines into a few equal-area parts — Iran two, Russia four — and
 * each part is named by direction from the country's centre. Cutting the outline
 * itself gives every part one clean boundary, so the map can draw the division with
 * a single faint line and leave nothing inside a part to mistake for a second one.
 * Built once per isolate, not per request.
 */
import { MAP_COUNTRIES } from './map-countries';
import type { ProvinceShape } from './province-data';

const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

type Ring = readonly number[];

function ringArea(ring: Ring): number {
	let total = 0;
	for (let i = 0; i + 3 < ring.length; i += 2) {
		const lon1 = ring[i] * DEG;
		const lat1 = ring[i + 1] * DEG;
		const lon2 = ring[i + 2] * DEG;
		const lat2 = ring[i + 3] * DEG;
		let dLon = lon2 - lon1;
		if (dLon > Math.PI) dLon -= Math.PI * 2;
		if (dLon < -Math.PI) dLon += Math.PI * 2;
		total += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
	}
	return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

function countryArea(rings: readonly Ring[]): number {
	let area = 0;
	for (const ring of rings) area += ringArea(ring);
	return area;
}

/** How many provinces a country gets, from its size: Iran 2, Russia 4. */
export function provinceTarget(areaKm2: number): number {
	if (areaKm2 >= 12_000_000) return 4;
	if (areaKm2 >= 4_000_000) return 3;
	if (areaKm2 >= 700_000) return 2;
	return 1;
}

function centroidOf(rings: readonly Ring[]): [number, number] {
	let lon = 0;
	let lat = 0;
	let count = 0;
	for (const ring of rings) {
		for (let i = 0; i + 1 < ring.length; i += 2) {
			lon += ring[i];
			lat += ring[i + 1];
			count++;
		}
	}
	if (!count) return [0, 0];
	return [lon / count, lat / count];
}

function distance(a: [number, number], b: [number, number]): number {
	const dLon = (a[0] - b[0]) * Math.cos(((a[1] + b[1]) / 2) * DEG);
	return Math.hypot(dLon, a[1] - b[1]);
}

const DIRECTION_NAMES: readonly string[] = [
	'شرقی',
	'شمال‌شرقی',
	'شمالی',
	'شمال‌غربی',
	'غربی',
	'جنوب‌غربی',
	'جنوبی',
	'جنوب‌شرقی'
];

function directionName(centre: [number, number], point: [number, number]): string {
	const dLon = (point[0] - centre[0]) * Math.cos(centre[1] * DEG);
	const dLat = point[1] - centre[1];
	if (Math.hypot(dLon, dLat) < 0.05) return 'استان مرکزی';
	const index = Math.round(((Math.atan2(dLat, dLon) / (Math.PI / 4) + 8) % 8)) % 8;
	return `استان ${DIRECTION_NAMES[index]}`;
}

type Point = [number, number];

function ringPoints(ring: Ring): Point[] {
	const points: Point[] = [];
	for (let i = 0; i + 1 < ring.length; i += 2) points.push([ring[i], ring[i + 1]]);
	return points;
}

function flatRing(points: readonly Point[]): number[] {
	const ring: number[] = [];
	for (const point of points) ring.push(point[0], point[1]);
	return ring;
}

/** Sutherland–Hodgman cut of a ring against one side of a straight line. */
function clipPoints(points: readonly Point[], axis: 0 | 1, limit: number, below: boolean): Point[] {
	const kept: Point[] = [];
	const inside = (point: Point) => (below ? point[axis] <= limit : point[axis] >= limit);
	for (let i = 0; i < points.length; i++) {
		const from = points[i];
		const to = points[(i + 1) % points.length];
		const fromIn = inside(from);
		if (fromIn) kept.push(from);
		if (fromIn === inside(to)) continue;
		const t = (limit - from[axis]) / (to[axis] - from[axis]);
		kept.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
	}
	return kept;
}

function sliceRings(rings: readonly Ring[], axis: 0 | 1, low: number, high: number): Ring[] {
	const sliced: Ring[] = [];
	for (const ring of rings) {
		let points = ringPoints(ring);
		if (Number.isFinite(low)) points = clipPoints(points, axis, low, false);
		if (points.length < 3) continue;
		if (Number.isFinite(high)) points = clipPoints(points, axis, high, true);
		if (points.length < 3) continue;
		sliced.push(flatRing(points));
	}
	return sliced;
}

function spanOf(rings: readonly Ring[], axis: 0 | 1): { low: number; high: number } {
	let low = Infinity;
	let high = -Infinity;
	for (const ring of rings) {
		for (let i = axis; i < ring.length; i += 2) {
			if (ring[i] < low) low = ring[i];
			if (ring[i] > high) high = ring[i];
		}
	}
	return { low, high };
}

/**
 * Cuts a country into a few parts with straight lines across its outline. Cutting
 * the coastline itself — rather than grouping the real divisions — gives every part
 * one clean boundary, so the map can show the parts with single faint lines and no
 * leftover seams inside them.
 */
function splitCountry(
	rings: readonly Ring[],
	target: number,
	centre: [number, number]
): ProvinceShape[] {
	const whole: ProvinceShape = { name: 'استان یکپارچه', rings: [...rings] };
	const total = countryArea(rings);
	if (target <= 1 || total <= 0) return [whole];
	const lon = spanOf(rings, 0);
	const lat = spanOf(rings, 1);
	const lonWidth = (lon.high - lon.low) * Math.cos(((lat.low + lat.high) / 2) * DEG);
	const axis: 0 | 1 = lonWidth >= lat.high - lat.low ? 0 : 1;
	const span = axis === 0 ? lon : lat;
	const width = span.high - span.low;
	if (!(width > 0)) return [whole];
	// Cuts land where the land area is split evenly, so no part is a sliver.
	const cuts: number[] = [span.low];
	for (let i = 1; i < target; i++) {
		const want = (total * i) / target;
		let low = span.low;
		let high = span.high;
		for (let step = 0; step < 24; step++) {
			const mid = (low + high) / 2;
			if (countryArea(sliceRings(rings, axis, -Infinity, mid)) < want) low = mid;
			else high = mid;
		}
		cuts.push((low + high) / 2);
	}
	cuts.push(span.high);
	const parts: ProvinceShape[] = [];
	for (let i = 0; i < target; i++) {
		const sliced = sliceRings(rings, axis, cuts[i], cuts[i + 1]);
		if (countryArea(sliced) < total * 0.02) continue;
		parts.push({ name: directionName(centre, centroidOf(sliced)), rings: sliced });
	}
	if (parts.length < 2) return [whole];
	const used = new Map<string, number>();
	for (const part of parts) {
		const seen = used.get(part.name) ?? 0;
		used.set(part.name, seen + 1);
		if (seen > 0) part.name = `${part.name} ${seen + 1}`;
	}
	return parts;
}


function build(): Record<string, readonly ProvinceShape[]> {
	const grouped: Record<string, readonly ProvinceShape[]> = {};
	for (const countryId of Object.keys(MAP_COUNTRIES)) {
		const outlines = MAP_COUNTRIES[countryId];
		if (!outlines.length) continue;
		const centre = centroidOf(outlines);
		grouped[countryId] = splitCountry(outlines, provinceTarget(countryArea(outlines)), centre);
	}
	return grouped;
}

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = build();

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
