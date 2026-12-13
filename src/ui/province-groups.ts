/**
 * Big provinces for a fast game. The map is not sliced by a rule: every country's
 * borders are written down by hand in `country-cuts.ts` — Iran two parts down the
 * middle of the plateau, Russia four from the Kara Sea to the Amur — so no two
 * countries are divided alike and no part is the mirror of its neighbour. Each
 * border leaves the coast where the map says, wanders over the land and comes back
 * on the other side; cutting the outline itself gives every part one clean boundary,
 * and only the stretches of the border that lie over land are drawn, so no line runs
 * out to sea or over a neighbouring island. Built once per isolate, not per request.
 */
import { COUNTRY_CUTS, type Cut } from './country-cuts';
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

/** How many provinces a country lands in when no borders are written for it. */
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

/**
 * A traced coastline can fold back over itself: the ring crosses its own path, fills
 * as two wedges, and the rim draws a line across the part. Each fold is cut away by
 * keeping the larger of the two loops the crossing makes, so the outline stays one
 * simple ring — and a border that only bends, without crossing, is left alone.
 */
function untangle(points: readonly Point[]): Point[] {
	let ring = points.map((point) => [point[0], point[1]] as Point);
	for (let pass = 0; pass < 60; pass++) {
		const n = ring.length;
		let cut = false;
		for (let i = 0; i < n && !cut; i++) {
			for (let j = i + 2; j < n && !cut; j++) {
				if (i === 0 && j === n - 1) continue;
				const hit = crossingPoint(ring[i]!, ring[(i + 1) % n]!, ring[j]!, ring[(j + 1) % n]!);
				if (!hit) continue;
				const forward: Point[] = [];
				for (let k = i + 1; k <= j; k++) forward.push(ring[k]!);
				forward.push(hit);
				const back: Point[] = [];
				for (let k = j + 1; k <= i + n; k++) back.push(ring[k % n]!);
				back.push(hit);
				ring = Math.abs(pointArea(forward)) >= Math.abs(pointArea(back)) ? forward : back;
				cut = true;
			}
		}
		if (!cut) break;
	}
	return ring;
}

function pointArea(points: readonly Point[]): number {
	let sum = 0;
	for (let i = 0; i < points.length; i++) {
		const a = points[i]!;
		const b = points[(i + 1) % points.length]!;
		sum += a[0] * b[1] - b[0] * a[1];
	}
	return sum / 2;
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

/** The shape of one hand-written border: how far it bows and how rough it runs. */
type Border = { amp: number; bend: number; turns: number; seed: number; start: number; span: number };

/** A pseudo-random value in [-1, 1) for one node of the noise, fixed by the seed. */
function nodeValue(index: number, seed: number): number {
	let hash = Math.imul(index ^ seed, 2246822519);
	hash = Math.imul(hash ^ (hash >>> 13), 3266489917);
	hash ^= hash >>> 16;
	return ((hash >>> 0) / 4294967296) * 2 - 1;
}

/**
 * Value noise: a run of random heights joined up, so it climbs and falls like a
 * drawn line. `sharp` joins the nodes with straight segments instead of rounding
 * them, which gives the corners a hand-drawn edge rather than a rolling curve.
 */
function noise(x: number, seed: number, sharp: boolean): number {
	const node = Math.floor(x);
	const part = x - node;
	const blend = sharp ? part : part * part * (3 - 2 * part);
	return nodeValue(node, seed) * (1 - blend) + nodeValue(node + 1, seed) * blend;
}

/**
 * Several sizes of noise added up: long swells, turns the size of a province, and
 * the small jitter of a line drawn by hand. The finest layer is joined straight,
 * so the border keeps sharp little kinks instead of looking like a wave.
 */
function fractal(x: number, seed: number, octaves: number): number {
	let sum = 0;
	let size = 1;
	let total = 0;
	let step = 1;
	for (let octave = 0; octave < octaves; octave++) {
		sum += size * noise(x * step + octave * 13.7, seed + octave * 1013, octave === octaves - 1);
		total += size;
		size *= 0.57;
		step *= 2.13;
	}
	return total > 0 ? sum / total : 0;
}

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
 * How far the land reaches along the cut, at one point of the crossing: the near
 * and far edge of the outline there, or null when that point of the crossing is
 * open water. A ring can be crossed in more than one place — Baja and the mainland
 * at the same height — so the stretch nearest the border so far is taken, and the
 * border keeps to the piece of land it is already on instead of leaping a bay.
 */
function landSpan(
	poly: readonly [number, number][],
	across: number,
	near: number
): [number, number] | null {
	const cuts: number[] = [];
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const xi = poly[i][0];
		const yi = poly[i][1];
		const xj = poly[j][0];
		const yj = poly[j][1];
		if (yi > across === yj > across) continue;
		cuts.push(xi + ((xj - xi) * (across - yi)) / (yj - yi));
	}
	if (cuts.length < 2) return null;
	cuts.sort((a, b) => a - b);
	let best: [number, number] | null = null;
	let bestGap = Number.POSITIVE_INFINITY;
	for (let i = 0; i + 1 < cuts.length; i += 2) {
		const span: [number, number] = [cuts[i], cuts[i + 1]];
		const gap = near < span[0] ? span[0] - near : near > span[1] ? near - span[1] : 0;
		if (gap < bestGap) {
			bestGap = gap;
			best = span;
		}
	}
	return best;
}

/**
 * The border written for one cut, read into a frame: a line that leaves the coast
 * at `from`, crosses the country and comes back at `to`. The line itself is the
 * axis the parts are told apart by; the border's bow and waves are measured in the
 * same frame so they can be written as fractions of the line's own length.
 */
function cutFrame(
	cut: Cut,
	centre: [number, number]
): { frame: Frame; level: number; width: number; border: Border } | null {
	const scale = Math.cos(centre[1] * DEG);
	const seed = hashSeed(`${cut.from[0]}:${cut.from[1]}:${cut.to[0]}:${cut.to[1]}`);
	// A border never runs straight down the map. One written nearly upright is turned
	// about its middle until it cuts across at an angle, so the parts read by eye as
	// pieces of land and not as strips ruled off a spreadsheet.
	let ax = cut.from[0] * scale;
	let ay = cut.from[1];
	let bx = cut.to[0] * scale;
	let by = cut.to[1];
	let dx = bx - ax;
	let dy = by - ay;
	let length = Math.hypot(dx, dy);
	if (!(length > 0.001)) return null;
	const bearing = Math.atan2(Math.abs(dx), Math.abs(dy));
	if (bearing < 30 * DEG) {
		const want = (32 + (seed % 22)) * DEG;
		const turn = (want - bearing) * (dx < 0 ? -1 : 1);
		const cosTurn = Math.cos(turn);
		const sinTurn = Math.sin(turn);
		const rx = dx * cosTurn - dy * sinTurn;
		const ry = dx * sinTurn + dy * cosTurn;
		const midX = (ax + bx) / 2;
		const midY = (ay + by) / 2;
		const half = Math.hypot(rx, ry) / 2;
		const ux = rx / (half * 2);
		const uy = ry / (half * 2);
		ax = midX - ux * half;
		ay = midY - uy * half;
		bx = midX + ux * half;
		by = midY + uy * half;
		dx = rx;
		dy = ry;
		length = half * 2;
	}
	const frame: Frame = {
		scale,
		cos: dy / length,
		sin: -dx / length,
		ref: (ax + bx) / (2 * scale)
	};
	const level = ax * frame.cos + ay * frame.sin;
	const acr = ay * frame.cos - ax * frame.sin;
	const acrEnd = by * frame.cos - bx * frame.sin;
	return {
		frame,
		level,
		width: length,
		border: {
			// Roughness is measured against the border's own length and pushed up so a
			// written border reads as a line drawn over the map, not a shallow arc.
			amp: (cut.wave ?? 0.03) * length * 1.9,
			bend: (cut.bend ?? 0) * length * 1.6,
			turns: cut.turns ?? 1.2,
			seed,
			start: Math.min(acr, acrEnd),
			span: Math.max(Math.abs(acrEnd - acr), 0.001)
		}
	};
}

/**
 * A border that comes up against the coast is squeezed along it over a short band
 * instead of being cut flat there, so the line keeps turning near the shore and no
 * stretch of it looks ruled with a straight edge.
 */
function squash(value: number, low: number, high: number, band: number): number {
	const room = high - low;
	const b = Math.min(band, room / 2);
	if (!(b > 1e-6)) return Math.min(high, Math.max(low, value));
	if (value < low + b) return low + b * Math.exp(Math.max(-40, (value - low - b) / b));
	if (value > high - b) return high - b * Math.exp(Math.max(-40, (high - b - value) / b));
	return value;
}

/**
 * The border between two parts: it leaves the coastline exactly where the cut met it
 * and comes back at the other side. Both parts of a cut ask for the same border,
 * so the line they share is one line, not two that nearly meet. The bow fades out at
 * both ends and the waves ride on it, so no border is straight or like its
 * neighbour's; wherever the border would leave the land it is pulled back onto the
 * cut, so no line runs out to sea.
 */
function borderArc(
	from: number,
	to: number,
	frame: Frame,
	level: number,
	width: number,
	border: Border,
	poly: readonly [number, number][],
	stops: readonly number[]
): Point[] {
	const low = Math.min(from, to);
	const span = Math.abs(to - from);
	if (!(span > 0.0001)) return [];
	// The two sides ask for this border in opposite directions. It is always drawn from
	// the low crossing up, and turned around for the side that asks the other way, so
	// both sides of one cut share exactly the same line and their fills meet.
	if (from > to) return borderArc(to, from, frame, level, width, border, poly, stops).reverse();
	const edges = [...new Set<number>([low, ...stops, to])].sort((a, b) => a - b);
	// The noise is read at the crossing itself, not at a fraction of this stretch, so two
	// pieces that meet along it are drawn by the same line wherever their ends fall.
	const reachOf = (across: number) => {
		let index = 0;
		while (index + 2 < edges.length && edges[index + 1]! < across) index++;
		const lo = edges[index] ?? low;
		const hi = edges[index + 1] ?? to;
		const spread = Math.abs(hi - lo);
		return { lo, hi, spread };
	};
	const wave = (across: number) => {
		const { lo, hi, spread } = reachOf(across);
		// The border is pinned to the coast at both ends of a stretch. Where the cut grazes
		// the shore and crosses it twice, that pinch is a stretch of its own, so the parts
		// still meet on the sand instead of one of them passing over the other.
		const u = spread > 1e-9 ? Math.min(1, Math.max(0, (across - lo) / spread)) : 0;
		const envelope = Math.min(1, 4 * u, 4 * (1 - u));
		const amp = Math.min(border.amp, spread * 0.46);
		const phase = ((across - border.start) / border.span) * border.turns;
		// One long bow over the whole line, so a border leans across the country instead of
		// running straight from coast to coast; the ends stay on the sand it meets.
		const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, (across - low) / span)));
		// How hard the line is shaken right here: quiet stretches read as a drawn line,
		// then the border breaks into bays and kinks, then it calms down again.
		const calm = 0.35 + 0.95 * (0.5 + 0.5 * noise(phase * 2.6 + 1.7, border.seed ^ 0x2c1b3d, false));
		const swell = fractal(phase * 1.7, border.seed ^ 0x5bd1, 2);
		const bays = fractal(phase * 4.2 + 2.7, border.seed ^ 0xa7f1, 2);
		const jitter = fractal(phase * 9.5 + 5.9, border.seed ^ 0x51ed, 1);
		return (
			envelope *
			(border.bend * 1.6 * bow +
				calm * amp * (0.95 * swell + 0.7 * bays + 0.2 * jitter))
		);
	};
	// A point every sixteenth of a degree of the crossing, so the small kinks of a hand
	// are drawn instead of averaged away; the cap keeps a continent's border from costing
	// pages.
	const steps = Math.max(40, Math.min(480, Math.round(span / 0.045) + 10));
	// The border is kept a little way inside the coast, not laid on it: a line that
	// grazes the shore leaves the outline crossing it again and again, and the slivers
	// between those crossings are too small to fill. That inset fades out at both ends,
	// so the line reaches the shore it was drawn to instead of stopping short of it.
	const margin = width * 0.02;
	const points: Point[] = [];
	// Where the border meets the coast is where it stands until it reaches land again.
	let held: [number, number] | null = [level, from];
	let last: number | null = null;
	for (let step = 1; step < steps; step++) {
		const t = step / steps;
		const across = low + span * t;
		// How far the land reaches along the cut at this point of the crossing: the
		// border is held inside that reach, so it can never be drawn over water or
		// wander onto a neighbouring island, and it can never fold back on itself.
		const near = held ? held[0] : level;
		const edge = Math.max(0, Math.min(1, 10 * ((across - low) / span), 10 * (1 - (across - low) / span)));
		const inset = margin * edge;
		const reach = landSpan(poly, across, near);
		// The cut is over a bay, a strait, or across to another lobe of the same
		// country. The border stays on the land it last stood on rather than leaping
		// the water, which would draw a line over the sea and pull the sea into one
		// of the parts; and it may only move within the land it can reach from where
		// it stands, so it never crosses itself.
		const reachable = !!reach && near >= reach[0] - inset && near <= reach[1] + inset;
		if (!reach || !reachable) {
			if (held) points.push(unproject(held[0], held[1], frame));
			continue;
		}
		const least = reach[0] + inset;
		const most = reach[1] - inset;
		if (least > most) {
			if (held) points.push(unproject(held[0], held[1], frame));
			continue;
		}
		// A pen cannot turn on a coin: the border may only move so far between two points of
		// the crossing, which turns the sharpest spikes into sharp corners a hand would draw.
		const stride = (span / steps) * 1.3;
		let along = squash(level + wave(across), least, most, (most - least) * 0.3);
		if (last !== null) along = last + Math.max(-stride, Math.min(stride, along - last));
		along = Math.min(most, Math.max(least, along));
		last = along;
		held = [along, across];
		points.push(unproject(along, across, frame));
	}
	return points;
}

/** Where a ring edge meets the cut, found by halving the edge. */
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
 * Cuts one seam to the stretch between two crossings, in the direction asked. Every
 * piece of a ring takes its border from the same seam, so two pieces that meet along
 * a stretch of it are cut by one line and their fills leave no gap between them.
 */
function sliceSeam(seam: readonly Point[], frame: Frame, from: number, to: number): Point[] {
	if (seam.length < 2) return [];
	const first = project(seam[0]!, frame)[1];
	const last = project(seam[seam.length - 1]!, frame)[1];
	const span = last - first;
	if (!(Math.abs(span) > 0.0001)) return [];
	const indexOf = (across: number) => ((across - first) / span) * (seam.length - 1);
	const at = (index: number): Point => {
		const held = Math.min(seam.length - 1, Math.max(0, index));
		const low = Math.floor(held);
		const high = Math.min(seam.length - 1, low + 1);
		const part = held - low;
		const a = seam[low]!;
		const b = seam[high]!;
		return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
	};
	const top = seam.length - 1;
	const start = Math.min(top, Math.max(0, indexOf(from)));
	const end = Math.min(top, Math.max(0, indexOf(to)));
	const points: Point[] = [at(start)];
	if (end >= start) {
		for (let index = Math.ceil(start); index <= Math.floor(end); index++) points.push(seam[index]!);
	} else {
		for (let index = Math.floor(start); index >= Math.ceil(end); index--) points.push(seam[index]!);
	}
	points.push(at(end));
	// Both ends of a stretch are the same crossing read twice; keep one of each.
	return points.filter((point, index) => {
		if (index === 0) return true;
		const before = points[index - 1]!;
		return Math.abs(before[0] - point[0]) > 1e-9 || Math.abs(before[1] - point[1]) > 1e-9;
	});
}

/**
 * Splits one ring across the cut, then closes every stretch with the border instead of
 * the line itself. A ring can be crossed several times, so every stretch that stays on
 * one side becomes its own piece.
 */
function splitRing(
	points: readonly Point[],
	frame: Frame,
	level: number,
	border: (from: number, to: number, stops: readonly number[], scale: number) => Point[]
): { below: Piece[]; above: Piece[] } {
	const below: Piece[] = [];
	const above: Piece[] = [];
	const n = points.length;
	if (n < 3) return { below, above };
	const side = points.map((point) => project(point, frame)[0] <= level);
	const acrossOf = (point: Point) => project(point, frame)[1];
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
	type Run = { points: Point[]; entry: number; exit: number; below: boolean };
	const runs: Run[] = [];
	// Begin at the crossing on the starting edge, so every run has an entry point.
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
		if (run.length >= 4) runs.push({ points: run, entry, exit, below: runBelow });
		entry = exit;
		runBelow = side[j];
		run = [cross];
	}
	if (!runs.length) return { below, above };
	// One seam over the whole crossing, then cut to each stretch: a piece that only
	// touches part of the crossing still lies on the same line as its neighbours.
	let lowest = Infinity;
	let highest = -Infinity;
	for (const piece of runs) {
		lowest = Math.min(lowest, piece.entry, piece.exit);
		highest = Math.max(highest, piece.entry, piece.exit);
	}
	const stops = runs.flatMap((piece) => [piece.entry, piece.exit]);
	const at = (scale: number) => {
		const seam = border(lowest, highest, stops, scale);
		return runs.map((piece) => sliceSeam(seam, frame, piece.exit, piece.entry));
	};
	// How often the border of each stretch crosses the coast it was drawn on. A border
	// that bends back over its own stretch makes the piece cross itself, and the rim
	// would run a stray line across the part; so the waves are eased down until no
	// stretch folds back, and a stretch that still does is closed with the plain chord
	// between its two crossings — straight, but never over the sand.
	const folds = (slices: Point[][]): number[] => {
		const counts: number[] = [];
		for (let r = 0; r < runs.length; r++) {
			const arc = runs[r]!.points;
			const slice = slices[r]!;
			let count = 0;
			for (let i = 0; i + 1 < arc.length; i++) {
				for (let j = 0; j + 1 < slice.length; j++) {
					if (properCross(arc[i]!, arc[i + 1]!, slice[j]!, slice[j + 1]!)) count++;
				}
			}
			counts.push(count);
		}
		return counts;
	};
	let slices = at(1);
	let counts = folds(slices);
	for (const scale of [0.7, 0.45, 0.25, 0.1, 0]) {
		if (!counts.some((count) => count > 0)) break;
		const tried = at(scale);
		const next = folds(tried);
		if (next.reduce((a, b) => a + b, 0) < counts.reduce((a, b) => a + b, 0)) {
			slices = tried;
			counts = next;
		}
	}
	for (let r = 0; r < runs.length; r++) {
		const piece = runs[r]!;
		(piece.below ? below : above).push({ points: piece.points.concat(slices[r]!), seam: slices[r]! });
	}
	return { below, above };
}

/** True when two segments cross each other and share neither end. */
function properCross(a: Point, b: Point, c: Point, d: Point): boolean {
	const turn = (p: Point, q: Point, r: Point) =>
		(q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
	const d1 = turn(a, b, c);
	const d2 = turn(a, b, d);
	const d3 = turn(c, d, a);
	const d4 = turn(c, d, b);
	return (
		((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
	);
}

/** Where two segments cross each other, or null when they do not cross cleanly. */
function crossingPoint(a: Point, b: Point, c: Point, d: Point): Point | null {
	const turn = (p: Point, q: Point, r: Point) =>
		(q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
	const d1 = turn(a, b, c);
	const d2 = turn(a, b, d);
	const d3 = turn(c, d, a);
	const d4 = turn(c, d, b);
	if (!(((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))))
		return null;
	const t = d1 / (d1 - d2);
	return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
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

/**
 * Keeps only the stretches of a border that lie over land, so no line crosses water.
 * The land tested is every outline of the part being cut, not just the one the line
 * was drawn on: a border that wanders onto an island of the same country is still
 * a border over land.
 */
function landStretches(
	seam: readonly Point[],
	outlines: readonly (readonly [number, number][])[],
	frame: Frame
): Ring[] {
	const stretches: Ring[] = [];
	let run: Point[] = [];
	let prev: Point | null = null;
	const overLand = (point: Point) => {
		const [along, across] = project(point, frame);
		return outlines.some((poly) => insideRing(poly, along, across));
	};
	for (const point of seam) {
		// A border that pinches at a strait has two points on the coast and water
		// between them: the step itself is over the sea, so the stretch ends there
		// instead of drawing a line across the water.
		const land =
			overLand(point) &&
			(!prev || overLand([(prev[0] + point[0]) / 2, (prev[1] + point[1]) / 2]));
		if (land) {
			// The first point on land still has a coast point before it; starting the
			// stroke on that point is what makes the border reach the shore.
			if (!run.length && prev) run.push(prev);
			run.push(point);
		} else {
			if (run.length && prev) {
				run.push(point);
				if (run.length >= 2) stretches.push(flatRing(run));
			}
			run = [];
		}
		prev = point;
	}
	if (run.length >= 2) stretches.push(flatRing(run));
	return stretches;
}

/**
 * Cuts one part in two along a border written by hand. Islands and small add-ons go
 * whole to the nearer side — cutting them would leave specks and let a border wander
 * over a neighbouring island — and a cut that would leave a sliver instead of a part
 * is refused, so the caller keeps the part whole.
 */
function cutPart(
	rings: readonly Ring[],
	cut: { frame: Frame; level: number; width: number; border: Border },
	seed: string,
	floor: number
): [CutSide, CutSide] | null {
	const { frame, level, width, border: shape } = cut;
	const outlines = rings.map((ring) => untangle(ringPoints(ring)));
	const projected = outlines.map((points) => points.map((point) => project(point, frame)));
	let totalFrame = 0;
	for (const points of outlines) totalFrame += frameArea(points, frame);
	if (!(totalFrame > 0)) return null;
	const below: CutSide = { rings: [], lines: [] };
	const above: CutSide = { rings: [], lines: [] };
	// A cut that clips a bay can leave a speck of a piece; drawing it would show a
	// stray line inside a part, so specks are left out.
	const keep = totalFrame * 0.006;
	let belowFrame = 0;
	let aboveFrame = 0;
	outlines.forEach((points, index) => {
		const poly = projected[index];
		// Islands and small add-ons go whole to the nearer side: cutting them would
		// leave specks and let a border wander over a neighbouring island.
		if (frameArea(points, frame) < totalFrame * 0.03) {
			let sum = 0;
			for (const pair of poly) sum += pair[0];
			if (sum / poly.length <= level) {
				below.rings.push(flatRing(points));
				belowFrame += frameArea(points, frame);
			} else {
				above.rings.push(flatRing(points));
				aboveFrame += frameArea(points, frame);
			}
			return;
		}
		const arc = (from: number, to: number, stops: readonly number[], scale: number) =>
			borderArc(
				from,
				to,
				frame,
				level,
				width,
				scale === 1 ? shape : { ...shape, amp: shape.amp * scale, bend: shape.bend * scale },
				poly,
				stops
			);
		const pieces = splitRing(points, frame, level, arc);
		for (const piece of pieces.below) {
			const size = frameArea(piece.points, frame);
			if (!(size > 0)) continue;
			// Every piece is kept so the two fills meet; only a piece too small to see is
			// left without its border line, so no stray stroke shows inside a part.
			below.rings.push(flatRing(piece.points));
			if (size >= keep) below.lines.push(...landStretches(piece.seam, projected, frame));
			belowFrame += size;
		}
		for (const piece of pieces.above) {
			const size = frameArea(piece.points, frame);
			if (!(size > 0)) continue;
			above.rings.push(flatRing(piece.points));
			if (size >= keep) above.lines.push(...landStretches(piece.seam, projected, frame));
			aboveFrame += size;
		}
	});
	// A border that leaves one side with less than a sixth of the part is not a
	// division but a shaving; the part stays whole instead. The same holds against the
	// country as a whole, so a chain of cuts cannot shave off a strip too small to tap.
	const least = Math.max(totalFrame * 0.15, floor);
	if (belowFrame < least || aboveFrame < least) return null;
	return [below, above];
}

/**
 * Cuts a country along the borders written for it, one after another. Each line is
 * drawn over the part it fits best and stops at that part's rim, so a border ends
 * where it meets another one and the map reads as provinces, not as a net of lines.
 */
function splitCountry(
	rings: readonly Ring[],
	countryId: string,
	centre: [number, number],
	cuts: readonly Cut[]
): { parts: ProvinceShape[]; seams: Ring[] } {
	const whole: ProvinceShape = { name: 'استان یکپارچه', rings: [...rings] };
	if (!cuts.length) return { parts: [whole], seams: [] };
	if (!(countryArea(rings) > 0)) return { parts: [whole], seams: [] };
	let parts: Ring[][] = [[...rings]];
	let lines: Ring[][] = [[]];
	for (const cut of cuts) {
		const built = cutFrame(cut, centre);
		if (!built) continue;
		// How small a side may be, measured against the whole country in this cut's
		// own frame: 2% of the country, so a line cannot shave off a strip too small
		// to tap while it still divides a big country into many parts.
		let countryFrame = 0;
		for (const ring of rings) countryFrame += frameArea(ringPoints(ring), built.frame);
		const floor = countryFrame * 0.02;
		const chosen = (() => {
			let index = -1;
			let size = 0;
			let result: { rings: Ring[]; lines: Ring[] }[] | null = null;
			parts.forEach((piece, at) => {
				const split = cutPart(piece, built, `${countryId}:${at}`, floor);
				if (!split) return;
				let area = 0;
				for (const ring of piece) area += frameArea(ringPoints(ring), built.frame);
				if (area <= size) return;
				index = at;
				size = area;
				result = split as unknown as { rings: Ring[]; lines: Ring[] }[];
			});
			return index < 0 || !result ? null : { index, split: result as { rings: Ring[]; lines: Ring[] }[] };
		})();
		if (!chosen) continue;
		const nextParts: Ring[][] = [];
		const nextLines: Ring[][] = [];
		parts.forEach((piece, index) => {
			if (index !== chosen.index) {
				nextParts.push(piece);
				nextLines.push(lines[index]);
				return;
			}
			nextParts.push(chosen.split[0].rings, chosen.split[1].rings);
			nextLines.push(chosen.split[0].lines, chosen.split[1].lines);
		});
		parts = nextParts;
		lines = nextLines;
	}
	if (parts.length < 2) return { parts: [whole], seams: [] };
	const used = new Map<string, number>();
	return { parts: parts.map((piece, index) => {
		const part: ProvinceShape = {
			name: directionName(centre, centroidOf(piece)),
			rings: piece,
			lines: lines[index]
		};
		const seen = used.get(part.name) ?? 0;
		used.set(part.name, seen + 1);
		if (seen > 0) part.name = `${part.name} ${seen + 1}`;
		return part;
	}), seams: [] };
}

function build(): {
	grouped: Record<string, readonly ProvinceShape[]>;
	seams: Record<string, readonly Ring[]>;
} {
	const grouped: Record<string, readonly ProvinceShape[]> = {};
	const seams: Record<string, readonly Ring[]> = {};
	for (const countryId of Object.keys(MAP_COUNTRIES)) {
		const outlines = MAP_COUNTRIES[countryId];
		if (!outlines.length) continue;
		const split = splitCountry(
			outlines,
			countryId,
			centroidOf(outlines),
			COUNTRY_CUTS[countryId] ?? []
		);
		grouped[countryId] = split.parts;
		const borders = split.parts.flatMap((part) => part.lines ?? []);
		if (borders.length) seams[countryId] = borders;
	}
	return { grouped, seams };
}

const built = build();

export const GROUPED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = built.grouped;

/** Every border line a country's parts share, drawn over the country as one stroke. */
export const COUNTRY_SEAMS: Readonly<Record<string, readonly Ring[]>> = built.seams;

export const PROVINCE_TOTAL = Object.values(GROUPED_PROVINCES).reduce(
	(sum, list) => sum + list.length,
	0
);
