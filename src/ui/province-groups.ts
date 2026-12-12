/**
 * Big provinces for a fast game. The map is cut, not named: each country is sliced
 * by wavy, uneven borders at random angles into a few parts — Iran two, Russia four —
 * and each part is named by direction from the country's centre. No rule keeps a
 * border straight, vertical or centred, and no rule makes the parts equal: a cut
 * takes somewhere between a third and two thirds of the largest part left. Cutting
 * the outline itself gives every part one clean boundary, so the map can draw the
 * division with a single faint line and leave nothing inside a part to mistake for a
 * second one. Built once per isolate, not per request.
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

/** Small deterministic PRNG so every isolate cuts a country the same way. */
function makeRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function hashSeed(text: string): number {
	let hash = 2166136261;
	for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
	return hash >>> 0;
}

type Frame = { scale: number; cos: number; sin: number; ref: number };

/** One run of an outline with the border it was closed by. */
type Piece = { points: Point[]; seam: Point[] };
type CutSide = { rings: Ring[]; lines: Ring[] };

/**
 * Turns a lon/lat into the cut frame. Longitude is taken nearest the frame's
 * reference, so a country that straddles the antimeridian is measured as one piece
 * of land instead of the whole way round the world.
 */
function project(point: Point, frame: Frame): [number, number] {
	let lon = point[0];
	if (lon - frame.ref > 180) lon -= 360;
	else if (lon - frame.ref < -180) lon += 360;
	lon *= frame.scale;
	return [lon * frame.cos + point[1] * frame.sin, -lon * frame.sin + point[1] * frame.cos];
}

function unproject(along: number, across: number, frame: Frame): Point {
	let lon = (along * frame.cos - across * frame.sin) / frame.scale;
	if (lon > 180) lon -= 360;
	else if (lon < -180) lon += 360;
	return [lon, along * frame.sin + across * frame.cos];
}

/** True when the point lies inside the outline, by ray casting in the cut frame. */
function insideRing(poly: readonly [number, number][], along: number, across: number): boolean {
	let inside = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const xi = poly[i][0];
		const yi = poly[i][1];
		const xj = poly[j][0];
		const yj = poly[j][1];
		if (yi > across !== yj > across && along < ((xj - xi) * (across - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

/**
 * The border between two parts: a wavy arc that leaves the coastline exactly where
 * the straight cut met it and comes back at the other side. Both parts of a cut ask
 * for the same arc, so the line they share is one line, not two that nearly meet.
 * The wave has three scales, so no border is straight, vertical or like its
 * neighbour's, and it fades out at both ends; wherever the wave would leave the
 * land it is pulled back onto the straight cut, so no border runs out to sea or
 * over a neighbouring island.
 */
function borderArc(
	from: number,
	to: number,
	frame: Frame,
	level: number,
	width: number,
	seed: string,
	poly: readonly [number, number][]
): Point[] {
	const low = Math.min(from, to);
	const span = Math.abs(to - from);
	if (!(span > 0.0001)) return [];
	const rng = makeRandom(hashSeed(`${seed}:${Math.round(low * 100)}:${Math.round(span * 100)}`));
	const amp = width * (0.022 + 0.018 * rng());
	const cycles = 0.9 + 0.8 * rng();
	const phase = rng() * Math.PI * 2;
	const wave = (t: number) => {
		const envelope = Math.sin(Math.PI * t);
		return (
			amp *
			envelope *
			(Math.sin(2 * Math.PI * cycles * t + phase) +
				0.3 * Math.sin(2 * Math.PI * cycles * 2.7 * t + phase * 1.7) +
				0.1 * Math.sin(2 * Math.PI * cycles * 6.3 * t + phase * 2.3))
		);
	};
	const steps = Math.max(10, Math.min(60, Math.round(span / 0.6)));
	const points: Point[] = [];
	for (let step = 1; step < steps; step++) {
		const u = step / steps;
		const t = from < to ? u : 1 - u;
		const across = low + span * t;
		let offset = wave(t);
		let point = unproject(level + offset, across, frame);
		if (!insideRing(poly, level + offset, across)) {
			let near = 0;
			let far = 1;
			for (let probe = 0; probe < 8; probe++) {
				const mid = (near + far) / 2;
				if (insideRing(poly, level + offset * mid, across)) near = mid;
				else far = mid;
			}
			offset *= near;
			point = unproject(level + offset, across, frame);
		}
		points.push(point);
	}
	return points;
}

/** Where a ring edge meets the straight cut, found by halving the edge. */
function edgeCrossing(a: Point, b: Point, aBelow: boolean, frame: Frame, level: number): Point {
	let lo = 0;
	let hi = 1;
	let cross = a;
	for (let step = 0; step < 20; step++) {
		const mid = (lo + hi) / 2;
		const point: Point = [a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid];
		const [along] = project(point, frame);
		if ((along <= level) === aBelow) lo = mid;
		else hi = mid;
		cross = point;
	}
	return cross;
}

/**
 * Splits one ring across a straight cut line, then closes every stretch with the
 * wavy border arc instead of the line itself. A ring can be crossed several times,
 * so every stretch that stays on one side becomes its own piece.
 */
function splitRing(
	points: readonly Point[],
	frame: Frame,
	level: number,
	border: (from: number, to: number) => Point[]
): { below: Piece[]; above: Piece[] } {
	const below: Piece[] = [];
	const above: Piece[] = [];
	const n = points.length;
	if (n < 3) return { below, above };
	const side = points.map((point) => project(point, frame)[0] <= level);
	let start = -1;
	for (let i = 0; i < n; i++) {
		if (side[i] !== side[(i + 1) % n]) {
			start = i;
			break;
		}
	}
	if (start < 0) {
		const whole = points.map((point) => [point[0], point[1]] as Point);
		(side[0] ? below : above).push({ points: whole, seam: [] });
		return { below, above };
	}
	// Begin at the crossing on the starting edge, so every run has an entry point.
	const acrossOf = (point: Point) => project(point, frame)[1];
	const first = edgeCrossing(points[start], points[(start + 1) % n], side[start], frame, level);
	let entry = acrossOf(first);
	let runBelow = side[(start + 1) % n];
	let run: Point[] = [first];
	for (let k = 1; k <= n; k++) {
		const i = (start + k) % n;
		const j = (start + k + 1) % n;
		const a = points[i];
		const b = points[j];
		run.push([a[0], a[1]]);
		if (side[i] === side[j]) continue;
		const cross = edgeCrossing(a, b, side[i], frame, level);
		const exit = acrossOf(cross);
		run.push(cross);
		const seam = border(exit, entry);
		if (run.length >= 4) (runBelow ? below : above).push({ points: run.concat(seam), seam });
		entry = exit;
		runBelow = side[j];
		run = [cross];
	}
	return { below, above };
}

/** Area of a piece in the cut's own frame, used only to throw away slivers. */
function frameArea(points: readonly Point[], frame: Frame): number {
	let sum = 0;
	for (let i = 0; i < points.length; i++) {
		const [ax, ay] = project(points[i], frame);
		const [bx, by] = project(points[(i + 1) % points.length], frame);
		sum += ax * by - bx * ay;
	}
	return Math.abs(sum) / 2;
}

/** Keeps only the stretches of a border that lie over land, so no line crosses water. */
function landStretches(
	seam: readonly Point[],
	poly: readonly [number, number][],
	frame: Frame
): Ring[] {
	const stretches: Ring[] = [];
	let run: Point[] = [];
	for (const point of seam) {
		const [along, across] = project(point, frame);
		if (insideRing(poly, along, across)) run.push(point);
		else {
			if (run.length >= 2) stretches.push(flatRing(run));
			run = [];
		}
	}
	if (run.length >= 2) stretches.push(flatRing(run));
	return stretches;
}

/**
 * Cuts one group of rings in two. The angle and the height are drawn at random, and
 * a few draws are tried so the cut lands on a line that runs over land: a line
 * across a bay would leave a border drawn over open water and parts joined only by
 * sea. The best of those draws is the one used.
 */
function cutPiece(
	rings: readonly Ring[],
	rng: () => number,
	centre: [number, number],
	seed: string
): [CutSide, CutSide] {
	const outlines = rings.map((ring) => ringPoints(ring));
	const ref = centre[0];
	let best: {
		frame: Frame;
		level: number;
		width: number;
		score: number;
		poly: readonly [number, number][];
	} | null = null;
	for (let draw = 0; draw < 12; draw++) {
		const angle = rng() * Math.PI;
		const frame: Frame = {
			scale: Math.cos(centre[1] * DEG),
			cos: Math.cos(angle),
			sin: Math.sin(angle),
			ref
		};
		let low = Infinity;
		let high = -Infinity;
		let acrossLow = Infinity;
		let acrossHigh = -Infinity;
		let poly: readonly [number, number][] = [];
		let bodyArea = -1;
		for (const points of outlines) {
			const projected = points.map((point) => project(point, frame));
			const area = frameArea(points, frame);
			if (area > bodyArea) {
				bodyArea = area;
				poly = projected;
			}
			for (const [along, across] of projected) {
				if (along < low) low = along;
				if (along > high) high = along;
				if (across < acrossLow) acrossLow = across;
				if (across > acrossHigh) acrossHigh = across;
			}
		}
		if (!(high > low)) continue;
		const width = high - low;
		const level = low + (0.35 + 0.3 * rng()) * width;
		let onLand = 0;
		const probes = 24;
		for (let probe = 0; probe < probes; probe++) {
			const across = acrossLow + ((acrossHigh - acrossLow) * (probe + 0.5)) / probes;
			if (insideRing(poly, level, across)) onLand++;
		}
		const score = onLand / probes;
		if (!best || score > best.score) best = { frame, level, width, score, poly };
	}
	if (!best) return [{ rings: [...rings], lines: [] }, { rings: [], lines: [] }];
	// A line that spends most of its length over water is no division at all; giving
	// nothing back makes the caller try another line.
	if (best.score < 0.5) return [{ rings: [...rings], lines: [] }, { rings: [], lines: [] }];
	const { frame, level, width } = best;
	const below: CutSide = { rings: [], lines: [] };
	const above: CutSide = { rings: [], lines: [] };
	let totalFrame = 0;
	for (const points of outlines) totalFrame += frameArea(points, frame);
	// A cut that clips a bay can leave a speck of a piece; drawing it would show a
	// stray line inside a part, so specks are left out.
	const keep = totalFrame * 0.006;
	for (const points of outlines) {
		const poly = points.map((point) => project(point, frame));
		// Islands and small add-ons go whole to the nearer side: cutting them would
		// leave specks and let a border wander over a neighbouring island.
		if (frameArea(points, frame) < totalFrame * 0.03) {
			let sum = 0;
			for (const pair of poly) sum += pair[0];
			(sum / poly.length <= level ? below : above).rings.push(flatRing(points));
			continue;
		}
		const border = (from: number, to: number) => borderArc(from, to, frame, level, width, seed, poly);
		const pieces = splitRing(points, frame, level, border);
		for (const piece of pieces.below) {
			if (frameArea(piece.points, frame) < keep) continue;
			below.rings.push(flatRing(piece.points));
			below.lines.push(...landStretches(piece.seam, poly, frame));
		}
		for (const piece of pieces.above) {
			if (frameArea(piece.points, frame) < keep) continue;
			above.rings.push(flatRing(piece.points));
			above.lines.push(...landStretches(piece.seam, poly, frame));
		}
	}
	return [below, above];
}

/**
 * Cuts a country into parts with wavy lines at random angles. Each cut takes the
 * largest part and splits it somewhere between a third and two thirds of its
 * width, so parts differ in size the way drawn borders do; no rule puts the line
 * straight, vertical or through the middle.
 */
function splitCountry(
	rings: readonly Ring[],
	target: number,
	centre: [number, number],
	seedText: string
): ProvinceShape[] {
	const whole: ProvinceShape = { name: 'استان یکپارچه', rings: [...rings] };
	const total = countryArea(rings);
	if (target <= 1 || total <= 0) return [whole];
	const rng = makeRandom(hashSeed(seedText));
	const pieces: Ring[][] = [[...rings]];
	const lines: Ring[][] = [[]];
	let tries = 0;
	while (pieces.length < target && tries < target * 6) {
		tries++;
		let at = 0;
		let biggest = -1;
		for (let i = 0; i < pieces.length; i++) {
			const size = countryArea(pieces[i]);
			if (size > biggest) {
				biggest = size;
				at = i;
			}
		}
		const [one, other] = cutPiece(pieces[at], rng, centre, `${seedText}:${tries}`);
		if (countryArea(one.rings) < total * 0.05 || countryArea(other.rings) < total * 0.05) continue;
		pieces.splice(at, 1, one.rings, other.rings);
		lines.splice(at, 1, one.lines, other.lines);
	}
	if (pieces.length < 2) return [whole];
	const used = new Map<string, number>();
	const parts = pieces.map((piece, index) => {
		const part: ProvinceShape = {
			name: directionName(centre, centroidOf(piece)),
			rings: piece,
			lines: lines[index]
		};
		const seen = used.get(part.name) ?? 0;
		used.set(part.name, seen + 1);
		if (seen > 0) part.name = `${part.name} ${seen + 1}`;
		return part;
	});
	return parts;
}


function build(): Record<string, readonly ProvinceShape[]> {
	const grouped: Record<string, readonly ProvinceShape[]> = {};
	for (const countryId of Object.keys(MAP_COUNTRIES)) {
		const outlines = MAP_COUNTRIES[countryId];
		if (!outlines.length) continue;
		const centre = centroidOf(outlines);
		grouped[countryId] = splitCountry(
			outlines,
			provinceTarget(countryArea(outlines)),
			centre,
			countryId
		);
	}
	return grouped;
}

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = build();

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
