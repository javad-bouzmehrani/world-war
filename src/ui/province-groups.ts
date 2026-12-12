/**
 * Big provinces for a fast game. The map data ships real first-level divisions
 * (1461 of them); the game wants a handful of large regions instead — Iran two,
 * Russia four — so this module merges each country's divisions into a few
 * compact groups and names them by direction from the country's centre.
 * Grouping runs once per isolate, not per request.
 */
import { MAP_COUNTRIES } from './map-countries';
import { GLOBE_PROVINCES, type ProvinceShape } from './province-data';
import { SOUTH_SEA_PROVINCES } from './south-sea-data';

/** Parts that are already the size the game wants, so they are not re-grouped. */
const FIXED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = {
	'south-sea': SOUTH_SEA_PROVINCES
};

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

function mergeProvinces(
	list: readonly ProvinceShape[],
	target: number,
	centre: [number, number]
): ProvinceShape[] {
	if (target <= 1 || list.length <= 1) {
		return [{ name: 'استان یکپارچه', rings: list.flatMap((province) => province.rings) }];
	}
	const points = list.map((province) => centroidOf(province.rings));
	// Deterministic k-means: the first centre is the division farthest from the
	// country's middle, the rest are the farthest from the centres chosen so far.
	let first = 0;
	let best = -1;
	for (let i = 0; i < points.length; i++) {
		const spread = distance(points[i], centre);
		if (spread > best) {
			best = spread;
			first = i;
		}
	}
	const centres: [number, number][] = [points[first]];
	while (centres.length < target) {
		let pick = 0;
		let farthest = -1;
		for (let i = 0; i < points.length; i++) {
			let nearest = Infinity;
			for (const c of centres) nearest = Math.min(nearest, distance(points[i], c));
			if (nearest > farthest) {
				farthest = nearest;
				pick = i;
			}
		}
		centres.push(points[pick]);
	}
	const assignment = new Array<number>(points.length).fill(0);
	for (let round = 0; round < 25; round++) {
		for (let i = 0; i < points.length; i++) {
			let nearest = 0;
			let bestDistance = Infinity;
			for (let k = 0; k < centres.length; k++) {
				const d = distance(points[i], centres[k]);
				if (d < bestDistance) {
					bestDistance = d;
					nearest = k;
				}
			}
			assignment[i] = nearest;
		}
		for (let k = 0; k < centres.length; k++) {
			let lon = 0;
			let lat = 0;
			let count = 0;
			for (let i = 0; i < points.length; i++) {
				if (assignment[i] !== k) continue;
				lon += points[i][0];
				lat += points[i][1];
				count++;
			}
			if (count) centres[k] = [lon / count, lat / count];
		}
	}
	const groups: ProvinceShape[] = centres.map((point, k) => ({
		name: directionName(centre, point),
		rings: list.filter((_, i) => assignment[i] === k).flatMap((province) => province.rings)
	}));
	const kept = groups.filter((group) => group.rings.length > 0);
	const used = new Map<string, number>();
	for (const group of kept) {
		const seen = used.get(group.name) ?? 0;
		used.set(group.name, seen + 1);
		if (seen > 0) group.name = `${group.name} ${seen + 1}`;
	}
	return kept;
}

function build(): Record<string, readonly ProvinceShape[]> {
	const grouped: Record<string, readonly ProvinceShape[]> = {};
	for (const countryId of Object.keys(MAP_COUNTRIES)) {
		const fixed = FIXED_PROVINCES[countryId];
		if (fixed) {
			grouped[countryId] = fixed;
			continue;
		}
		// The Palestinian territories only ship as part of the Israel division set;
		// the neighbours folded into the country add no provinces of their own.
		const provinces = countryId === 'palestine' ? GLOBE_PROVINCES.israel ?? [] : GLOBE_PROVINCES[countryId] ?? [];
		if (!provinces.length) continue;
		const outlines = MAP_COUNTRIES[countryId];
		const centre = centroidOf(outlines);
		grouped[countryId] = mergeProvinces(provinces, provinceTarget(countryArea(outlines)), centre);
	}
	return grouped;
}

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = build();

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
