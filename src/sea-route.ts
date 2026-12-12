/**
 * Ships go where there is water: shortest sea lane between two real ports over a
 * 0.25° land mask, found with A* and cached per country pair.
 */
import { baseCountryId } from './country-ids';
import { SEA_GRID_COLUMNS, SEA_GRID_ROWS, SEA_GRID_STEP, SEA_LAND_BITS } from './sea-grid';

export interface GeoPoint {
	lat: number;
	lon: number;
}

/** The port each country's freight sails from: a real harbour on open water. */
export const SEA_PORTS: Readonly<Record<string, GeoPoint>> = {
	iran: { lat: 27.1, lon: 56.3 },
	iraq: { lat: 29.9, lon: 48.6 },
	turkey: { lat: 36.79, lon: 34.63 },
	'saudi-arabia': { lat: 21.5, lon: 39.2 },
	uae: { lat: 25.3, lon: 55.3 },
	qatar: { lat: 25.3, lon: 51.5 },
	oman: { lat: 23.6, lon: 58.6 },
	kuwait: { lat: 29.4, lon: 48.0 },
	egypt: { lat: 31.2, lon: 32.3 },
	israel: { lat: 32.8, lon: 34.9 },
	russia: { lat: 59.9, lon: 30.2 },
	germany: { lat: 53.5, lon: 10.0 },
	france: { lat: 49.5, lon: 0.1 },
	italy: { lat: 44.4, lon: 8.9 },
	spain: { lat: 41.4, lon: 2.2 },
	greece: { lat: 37.9, lon: 23.6 },
	poland: { lat: 54.4, lon: 18.7 },
	ukraine: { lat: 46.5, lon: 30.7 },
	'united-kingdom': { lat: 50.9, lon: -1.4 },
	'united-states': { lat: 40.7, lon: -74.0 },
	canada: { lat: 44.6, lon: -63.6 },
	mexico: { lat: 19.2, lon: -96.1 },
	brazil: { lat: -24.0, lon: -46.3 },
	argentina: { lat: -34.6, lon: -58.4 },
	china: { lat: 31.2, lon: 121.5 },
	japan: { lat: 35.4, lon: 139.6 },
	'south-korea': { lat: 35.1, lon: 129.0 },
	'north-korea': { lat: 38.7, lon: 125.4 },
	india: { lat: 19.1, lon: 72.9 },
	pakistan: { lat: 24.9, lon: 67.0 },
	vietnam: { lat: 20.9, lon: 106.7 },
	thailand: { lat: 13.7, lon: 100.5 },
	indonesia: { lat: -6.1, lon: 106.9 },
	malaysia: { lat: 3.0, lon: 101.4 },
	singapore: { lat: 1.3, lon: 103.8 },
	australia: { lat: -33.9, lon: 151.2 },
	'south-africa': { lat: -29.9, lon: 31.0 },
	nigeria: { lat: 6.4, lon: 3.4 },
};

export function hasPort(countryId: string): boolean {
	return Object.prototype.hasOwnProperty.call(SEA_PORTS, baseCountryId(countryId));
}

const rad = Math.PI / 180;

function greatCircleKm(a: GeoPoint, b: GeoPoint): number {
	const dLat = (b.lat - a.lat) * rad;
	const dLon = (b.lon - a.lon) * rad;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
	return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

let water: Uint8Array | null = null;

function waterMap(): Uint8Array {
	if (water) return water;
	const bytes = atob(SEA_LAND_BITS);
	const cells = new Uint8Array(SEA_GRID_COLUMNS * SEA_GRID_ROWS);
	for (let i = 0; i < cells.length; i++) {
		cells[i] = (bytes.charCodeAt(i >> 3) >> (i & 7)) & 1 ? 0 : 1;
	}
	water = cells;
	return cells;
}

function cellOf(lat: number, lon: number): [number, number] {
	let x = Math.floor((lon + 180) / SEA_GRID_STEP);
	if (x >= SEA_GRID_COLUMNS) x -= SEA_GRID_COLUMNS;
	if (x < 0) x += SEA_GRID_COLUMNS;
	let y = Math.floor((lat + 90) / SEA_GRID_STEP);
	y = Math.max(0, Math.min(SEA_GRID_ROWS - 1, y));
	return [x, y];
}

function centreOf(x: number, y: number): GeoPoint {
	return { lat: -90 + (y + 0.5) * SEA_GRID_STEP, lon: -180 + (x + 0.5) * SEA_GRID_STEP };
}

function isWater(x: number, y: number): boolean {
	if (y < 0 || y >= SEA_GRID_ROWS) return false;
	const lat = -90 + (y + 0.5) * SEA_GRID_STEP;
	// Ice: no cargo lane takes the Northwest Passage or sails the Antarctic.
	if (lat > 66 || lat < -60) return false;
	const wrapped = ((x % SEA_GRID_COLUMNS) + SEA_GRID_COLUMNS) % SEA_GRID_COLUMNS;
	return waterMap()[y * SEA_GRID_COLUMNS + wrapped] === 1;
}

/**
 * The open ocean, filled once from the Atlantic. A harbour tucked behind a
 * lagoon or a narrow river mouth must reach this water, or its lanes would sit
 * in a closed basin that no other port can enter.
 */
let oceanMap: Uint8Array | null = null;
function ocean(): Uint8Array {
	if (oceanMap) return oceanMap;
	const cols = SEA_GRID_COLUMNS;
	const rows = SEA_GRID_ROWS;
	const water = waterMap();
	const map = new Uint8Array(cols * rows);
	let seed = -1;
	outer: for (let y = Math.floor(rows / 2) - 4; y <= Math.floor(rows / 2) + 4; y++) {
		for (let x = Math.floor(cols * 0.4); x < cols; x++) {
			const i = y * cols + x;
			if (water[i] === 1) {
				seed = i;
				break outer;
			}
		}
	}
	if (seed < 0) return (oceanMap = map);
	const queue = new Int32Array(cols * rows);
	let head = 0;
	let tail = 0;
	queue[tail++] = seed;
	map[seed] = 1;
	while (head < tail) {
		const current = queue[head++];
		const x = current % cols;
		const y = Math.floor(current / cols);
		for (let k = 0; k < 8; k++) {
			const dx = k < 4 ? [1, -1, 0, 0][k] : [1, 1, -1, -1][k - 4];
			const dy = k < 4 ? [0, 0, 1, -1][k] : [1, -1, 1, -1][k - 4];
			const ny = y + dy;
			if (ny < 0 || ny >= rows) continue;
			const nx = (x + dx + cols) % cols;
			const next = ny * cols + nx;
			if (map[next] === 1 || water[next] !== 1) continue;
			if (dx !== 0 && dy !== 0) {
				const sideA = y * cols + ((x + dx + cols) % cols);
				const sideB = ny * cols + x;
				if (water[sideA] !== 1 || water[sideB] !== 1) continue;
			}
			map[next] = 1;
			queue[tail++] = next;
		}
	}
	return (oceanMap = map);
}

function onOcean(x: number, y: number): boolean {
	if (y < 0 || y >= SEA_GRID_ROWS) return false;
	const wrapped = ((x % SEA_GRID_COLUMNS) + SEA_GRID_COLUMNS) % SEA_GRID_COLUMNS;
	return ocean()[y * SEA_GRID_COLUMNS + wrapped] === 1;
}

/** The nearest ocean cell to a port, so a harbour just inside the coast works. */
function nearestWater(cell: [number, number]): [number, number] | null {
	if (onOcean(cell[0], cell[1])) return cell;
	for (let radius = 1; radius <= 24; radius++) {
		for (let dy = -radius; dy <= radius; dy++) {
			for (let dx = -radius; dx <= radius; dx++) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
				if (onOcean(cell[0] + dx, cell[1] + dy)) return [cell[0] + dx, cell[1] + dy];
			}
		}
	}
	return null;
}

export interface SeaRoute {
	ok: boolean;
	reasonFa: string | null;
	distanceKm: number;
	points: GeoPoint[];
}

const NONE = (reasonFa: string): SeaRoute => ({ ok: false, reasonFa, distanceKm: 0, points: [] });

class Heap {
	private scores: number[] = [];
	private nodes: number[] = [];
	push(score: number, node: number): void {
		this.scores.push(score);
		this.nodes.push(node);
		let i = this.scores.length - 1;
		while (i > 0) {
			const parent = (i - 1) >> 1;
			if (this.scores[parent] <= this.scores[i]) break;
			this.swap(parent, i);
			i = parent;
		}
	}
	pop(): [number, number] | undefined {
		if (!this.scores.length) return undefined;
		const out: [number, number] = [this.scores[0], this.nodes[0]];
		const lastScore = this.scores.pop() as number;
		const lastNode = this.nodes.pop() as number;
		if (this.scores.length) {
			this.scores[0] = lastScore;
			this.nodes[0] = lastNode;
			let i = 0;
			for (;;) {
				const left = i * 2 + 1;
				const right = left + 1;
				let best = i;
				if (left < this.scores.length && this.scores[left] < this.scores[best]) best = left;
				if (right < this.scores.length && this.scores[right] < this.scores[best]) best = right;
				if (best === i) break;
				this.swap(best, i);
				i = best;
			}
		}
		return out;
	}
	private swap(a: number, b: number): void {
		[this.scores[a], this.scores[b]] = [this.scores[b], this.scores[a]];
		[this.nodes[a], this.nodes[b]] = [this.nodes[b], this.nodes[a]];
	}
	get size(): number {
		return this.scores.length;
	}
}

const NEIGHBOURS: [number, number][] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1],
];

const cache = new Map<string, SeaRoute>();

/** The shortest lane that stays on water, in kilometres and as points to draw. */
export function seaRoute(fromCountry: string, toCountry: string): SeaRoute {
	const key = `${fromCountry}>${toCountry}`;
	const hit = cache.get(key);
	if (hit) return hit;
	const fromPort = SEA_PORTS[fromCountry];
	const toPort = SEA_PORTS[toCountry];
	if (!fromPort) {
		const out = NONE('کشور مبدأ به دریا راه ندارد.');
		cache.set(key, out);
		return out;
	}
	if (!toPort) {
		const out = NONE('کشور مقصد به دریا راه ندارد.');
		cache.set(key, out);
		return out;
	}
	const start = nearestWater(cellOf(fromPort.lat, fromPort.lon));
	const goal = nearestWater(cellOf(toPort.lat, toPort.lon));
	if (!start || !goal) {
		const out = NONE('بندری روی آب باز برای این کشور پیدا نشد.');
		cache.set(key, out);
		return out;
	}
	const cols = SEA_GRID_COLUMNS;
	const goalPoint = centreOf(goal[0], goal[1]);
	const size = cols * SEA_GRID_ROWS;
	const best = new Float64Array(size).fill(Infinity);
	const prev = new Int32Array(size).fill(-1);
	const done = new Uint8Array(size);
	const startIndex = start[1] * cols + start[0];
	const goalIndex = goal[1] * cols + goal[0];
	best[startIndex] = 0;
	const open = new Heap();
	open.push(greatCircleKm(centreOf(start[0], start[1]), goalPoint), startIndex);
	let expanded = 0;
	let found = false;
	while (open.size > 0 && expanded < 3_000_000) {
		const popped = open.pop();
		if (!popped) break;
		const current = popped[1];
		if (done[current]) continue;
		if (current === goalIndex) {
			found = true;
			break;
		}
		done[current] = 1;
		expanded++;
		const cx = current % cols;
		const cy = Math.floor(current / cols);
		const here = centreOf(cx, cy);
		for (const [dx, dy] of NEIGHBOURS) {
			const nx = (cx + dx + cols) % cols;
			const ny = cy + dy;
			if (!isWater(nx, ny)) continue;
			if (dx !== 0 && dy !== 0 && (!isWater(cx + dx, cy) || !isWater(cx, cy + dy))) continue;
			const next = ny * cols + nx;
			if (done[next]) continue;
			const there = centreOf(nx, ny);
			const cost = best[current] + greatCircleKm(here, there);
			if (cost >= best[next]) continue;
			best[next] = cost;
			prev[next] = current;
			open.push(cost + greatCircleKm(there, goalPoint), next);
		}
	}
	if (!found) {
		const out = NONE('مسیر دریایی بازی بین این دو بندر نیست.');
		cache.set(key, out);
		return out;
	}
	const lane: GeoPoint[] = [fromPort];
	let index = goalIndex;
	const cells: GeoPoint[] = [];
	while (index !== -1) {
		cells.push(centreOf(index % cols, Math.floor(index / cols)));
		index = prev[index];
	}
	cells.reverse();
	lane.push(...cells);
	lane.push(toPort);
	let distance = 0;
	for (let i = 1; i < lane.length; i++) distance += greatCircleKm(lane[i - 1], lane[i]);
	const out: SeaRoute = { ok: true, reasonFa: null, distanceKm: Math.round(distance), points: unwrap(smooth(lane)) };
	cache.set(key, out);
	cache.set(`${toCountry}>${fromCountry}`, { ...out, points: [...out.points].reverse() });
	return out;
}

/**
 * Keeps longitudes continuous across the date line: a Pacific lane goes from
 * 179.5° to 180.5° instead of jumping to -179.5°, so the drawn line and the ship
 * never race the wrong way round the world.
 */
function unwrap(points: GeoPoint[]): GeoPoint[] {
	const out = points.map((point) => ({ lat: point.lat, lon: point.lon }));
	for (let i = 1; i < out.length; i++) {
		let delta = out[i].lon - out[i - 1].lon;
		while (delta > 180) {
			out[i].lon -= 360;
			delta -= 360;
		}
		while (delta < -180) {
			out[i].lon += 360;
			delta += 360;
		}
	}
	return out;
}

/**
 * Simplifies a lane down to the fewest points whose straight segments still run
 * over open water: a plain Douglas–Peucker cut the corners of narrow straits and
 * made ships graze coasts, so a segment is only kept when it is water all the way.
 */
function smooth(points: GeoPoint[]): GeoPoint[] {
	if (points.length <= 2) return points;
	const keep = new Uint8Array(points.length);
	keep[0] = keep[points.length - 1] = 1;
	const split = (a: number, b: number, depth: number): void => {
		if (b - a < 2) return;
		if (depth < 24 && segmentOnWater(points[a], points[b])) return;
		let best = -1;
		let bestD = -1;
		const dx = points[b].lon - points[a].lon;
		const dy = points[b].lat - points[a].lat;
		const len = dx * dx + dy * dy;
		for (let i = a + 1; i < b; i++) {
			let t = 0;
			if (len > 0) t = Math.max(0, Math.min(1, ((points[i].lon - points[a].lon) * dx + (points[i].lat - points[a].lat) * dy) / len));
			const ex = points[a].lon + t * dx - points[i].lon;
			const ey = points[a].lat + t * dy - points[i].lat;
			const d = ex * ex + ey * ey;
			if (d > bestD) {
				bestD = d;
				best = i;
			}
		}
		const middle = best > a + 1 && best < b - 1 ? best : (a + Math.floor((b - a) / 2));
		if (middle <= a || middle >= b) return;
		keep[middle] = 1;
		split(a, middle, depth + 1);
		split(middle, b, depth + 1);
	};
	split(0, points.length - 1, 0);
	return points.filter((_, i) => keep[i] === 1);
}

/** Walks a straight piece of lane and reports whether every sample is open water. */
function walkLane(a: GeoPoint, b: GeoPoint, onSample: (x: number, y: number) => void): void {
	let dLon = b.lon - a.lon;
	if (dLon > 180) dLon -= 360;
	if (dLon < -180) dLon += 360;
	const dLat = b.lat - a.lat;
	const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dLon), Math.abs(dLat)) / 0.08));
	// Harbours sit on the coast, so their own cells are allowed to be land.
	const [ax, ay] = cellOf(a.lat, a.lon);
	const [bx, by] = cellOf(b.lat, b.lon);
	for (let s = 1; s < steps; s++) {
		const t = s / steps;
		const [x, y] = cellOf(a.lat + dLat * t, a.lon + dLon * t);
		if ((x === ax && y === ay) || (x === bx && y === by)) continue;
		onSample(x, y);
	}
}

function segmentOnWater(a: GeoPoint, b: GeoPoint): boolean {
	let wet = true;
	walkLane(a, b, (x, y) => {
		if (!isWater(x, y)) wet = false;
	});
	return wet;
}

/** How much of the lane runs over water, segment by segment, for the tests. */
export function laneWaterShare(points: GeoPoint[]): number {
	if (points.length < 2) return 0;
	let inside = 0;
	let total = 0;
	for (let i = 1; i < points.length; i++) {
		walkLane(points[i - 1], points[i], (x, y) => {
			total++;
			if (isWater(x, y)) inside++;
		});
	}
	return total === 0 ? 1 : inside / total;
}
