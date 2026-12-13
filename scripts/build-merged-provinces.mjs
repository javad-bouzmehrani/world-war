/**
 * Merges the real first-level provinces into game-sized parts.
 *
 * A province smaller than a third of Iran is folded into the neighbour it shares
 * the longest border with, and a run of small provinces next to each other
 * collapses into one part. The provinces were generalised one by one, so their
 * shared borders do not line up exactly; merging them by cutting matching edges
 * leaves stray lines through the merged part. Instead every country is painted
 * once on a grid — a small fraction of a pixel across the globe — with each part
 * a label, and the outline of a part is traced between labels. Two parts then
 * meet on the same line, and a merged part has no line through it.
 *
 * Run: node scripts/build-merged-provinces.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { GLOBE_PROVINCES } from '../src/ui/province-data.ts';
import { GLOBE_COUNTRIES } from '../src/ui/globe-data.ts';
import { PALESTINE_RINGS } from '../src/ui/palestine-data.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const R = 6371.0088;
const RAD = Math.PI / 180;
const MIN_FRACTION = 1 / 3;
const CAP = 1400; // grid cells across the longer side of a country

function ringArea(ring) {
	let sum = 0;
	for (let i = 0; i < ring.length; i += 2) {
		const j = (i + 2) % ring.length;
		let dl = (ring[j] - ring[i]) * RAD;
		if (dl > Math.PI) dl -= 2 * Math.PI;
		if (dl < -Math.PI) dl += 2 * Math.PI;
		sum += dl * (Math.sin(ring[i + 1] * RAD) + Math.sin(ring[j + 1] * RAD));
	}
	return Math.abs(sum) * R * R / 2;
}

const areaOf = (rings) => rings.reduce((sum, ring) => sum + ringArea(ring), 0);
const key = (lon, lat) => lon.toFixed(3) + ',' + lat.toFixed(3);
const edgeKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

/** A ring that straddles the antimeridian is moved east of it, whole. */
function unwrap(ring) {
	let min = Infinity;
	let max = -Infinity;
	for (let i = 0; i < ring.length; i += 2) {
		if (ring[i] < min) min = ring[i];
		if (ring[i] > max) max = ring[i];
	}
	if (max - min <= 180) return ring;
	const out = ring.slice();
	for (let i = 0; i < out.length; i += 2) if (out[i] < 0) out[i] += 360;
	return out;
}

/** Distance in degrees between the closest pair of points of two shapes. */
function gap(ringsA, ringsB) {
	let best = Infinity;
	for (const ring of ringsB) {
		for (let i = 0; i < ring.length; i += 2) {
			for (const other of ringsA) {
				for (let j = 0; j < other.length; j += 2) {
					const dx = Math.abs(ring[i] - other[j]);
					if (dx > best) continue;
					const dy = Math.abs(ring[i + 1] - other[j + 1]);
					if (dx * dx + dy * dy < best * best) best = Math.hypot(dx, dy);
				}
			}
		}
	}
	return best;
}

/** smooth value noise, so a border shared by two parts gets the same wobble */
function noiseAt(x, y, seed) {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const fx = x - ix;
	const fy = y - iy;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const hash = (cx, cy) => {
		let h = cx * 374761393 + cy * 668265263 + seed * 144665;
		h = (h ^ (h >> 13)) * 1274126177;
		return ((h ^ (h >> 16)) & 0x7fffffff) / 0x7fffffff;
	};
	const a = hash(ix, iy);
	const b = hash(ix + 1, iy);
	const c = hash(ix, iy + 1);
	const d = hash(ix + 1, iy + 1);
	return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

/**
 * Real provinces meet along long straight runs, which read as a grid once
 * merged. Split those runs and push every vertex by a smooth field that depends
 * on position only, so two parts sharing a border get the same push and the
 * border stays a single line.
 */
function wobble(ring, cell) {
	let pts = ring;
	if (pts.length >= 4 && pts[0] === pts[pts.length - 2] && pts[1] === pts[pts.length - 1]) {
		pts = pts.slice(0, pts.length - 2);
	}
	const step = Math.max(cell * 5, 0.3);
	const reach = Math.max(cell * 6, 0.16);
	const spread = Math.max(cell * 26, 1.9);
	const fine = reach * 0.35;
	const narrow = spread * 0.3;
	const points = [];
	for (let i = 0; i < pts.length; i += 2) {
		const j = (i + 2) % pts.length;
		const x = pts[i];
		const y = pts[i + 1];
		const nx = pts[j];
		const ny = pts[j + 1];
		const len = Math.hypot(nx - x, ny - y);
		// A long straight run is where a hand-drawn border would bow out, so the
		// push grows towards the middle of it and comes back to nothing at the
		// ends, where neighbouring parts meet.
		const bow = Math.min(1.3, Math.max(0, (len - spread * 2) / (spread * 4)));
		points.push([x, y, 1]);
		const cuts = Math.min(60, Math.floor(len / step));
		for (let k = 1; k <= cuts; k++) {
			const t = k / (cuts + 1);
			points.push([x + (nx - x) * t, y + (ny - y) * t, 1 + bow * Math.sin(Math.PI * t)]);
		}
	}
	const out = [];
	for (const [x, y, scale] of points) {
		const push = reach * Math.min(2.1, scale);
		const dx =
			(noiseAt(x / spread, y / spread, 1) - 0.5) * 2 * push +
			(noiseAt(x / narrow, y / narrow, 3) - 0.5) * 2 * fine;
		const dy =
			(noiseAt(x / spread, y / spread, 2) - 0.5) * 2 * push +
			(noiseAt(x / narrow, y / narrow, 4) - 0.5) * 2 * fine;
		out.push(x + dx, y + dy);
	}
	out.push(out[0], out[1]);
	return out;
}

/** Douglas-Peucker over one open length of a ring, endpoints already kept. */
function thin(points, keep, first, last, tol) {
	const stack = [[first, last]];
	while (stack.length) {
		const [a, b] = stack.pop();
		const [x1, y1] = points[a];
		const [x2, y2] = points[b];
		const dx = x2 - x1;
		const dy = y2 - y1;
		const len = Math.hypot(dx, dy);
		if (len < 1e-12) continue;
		let far = -1;
		let farAt = 0;
		for (let i = a + 1; i < b; i++) {
			const [x, y] = points[i];
			const d = Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / len;
			if (d > far) {
				far = d;
				farAt = i;
			}
		}
		if (far > tol) {
			keep[farAt] = 1;
			stack.push([a, farAt], [farAt, b]);
		}
	}
}

/** Douglas-Peucker on a flat closed ring, tolerance in degrees. */
function simplify(ring, tol) {
	const points = [];
	for (let i = 0; i < ring.length; i += 2) points.push([ring[i], ring[i + 1]]);
	if (points.length < 4) return ring;
	const keep = new Uint8Array(points.length);
	keep[0] = 1;
	keep[points.length - 1] = 1;
	// The ring's two ends are the same point, so the line between them has no
	// length and every distance to it is zero. Split at the point farthest from
	// the start instead, and thin the two halves as open lines.
	let mid = 1;
	let reach = -1;
	for (let i = 1; i < points.length - 1; i++) {
		const d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1]);
		if (d > reach) {
			reach = d;
			mid = i;
		}
	}
	keep[mid] = 1;
	thin(points, keep, 0, mid, tol);
	thin(points, keep, mid, points.length - 1, tol);
	const out = [];
	for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i][0], points[i][1]);
	return out;
}

/**
 * Paints every part of one country on a grid of labels and traces each label's
 * outline. Parts meet on exactly the same cells, so no line can slip between.
 */
function dissolve(groups, drawn = true) {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const group of groups) {
		for (const ring of group.rings) {
			for (let i = 0; i < ring.length; i += 2) {
				minX = Math.min(minX, ring[i]);
				maxX = Math.max(maxX, ring[i]);
				minY = Math.min(minY, ring[i + 1]);
				maxY = Math.max(maxY, ring[i + 1]);
			}
		}
	}
	const cell = Math.max(maxX - minX, maxY - minY) / CAP;
	const cols = Math.ceil((maxX - minX) / cell) + 2;
	const rows = Math.ceil((maxY - minY) / cell) + 2;
	const x0 = minX - cell;
	const y0 = minY - cell;
	const labels = new Int16Array(cols * rows).fill(-1);
	const at = (col, row) =>
		col < 0 || row < 0 || col >= cols || row >= rows ? -1 : labels[row * cols + col];

	groups.forEach((group, index) => {
		for (let row = 0; row < rows; row++) {
			const y = y0 + (row + 0.5) * cell;
			// Each ring is filled on its own: provinces were simplified one by one
			// and neighbouring rings overlap by a sliver, so an even-odd fill of the
			// whole group would punch those overlaps out as holes.
			for (const ring of group.rings) {
				const xs = [];
				for (let i = 0; i < ring.length; i += 2) {
					const j = (i + 2) % ring.length;
					const ay = ring[i + 1];
					const by = ring[j + 1];
					if (ay === by) continue;
					if (ay > y !== by > y) {
						xs.push(ring[i] + ((y - ay) / (by - ay)) * (ring[j] - ring[i]));
					}
				}
				if (xs.length < 2) continue;
				xs.sort((a, b) => a - b);
				for (let i = 0; i + 1 < xs.length; i += 2) {
					const from = Math.max(0, Math.ceil((xs[i] - x0) / cell - 0.5));
					const to = Math.min(cols - 1, Math.floor((xs[i + 1] - x0) / cell - 0.5));
					for (let col = from; col <= to; col++) labels[row * cols + col] = index;
				}
			}
		}
	});

	// Cells of one part that only touch at a corner belong to two separate
	// contours, which is where the thousands of one-cell speckles come from.
	// Close the corner with an unowned cell so the part stays one piece.
	for (let row = 0; row + 1 < rows; row++) {
		for (let col = 0; col + 1 < cols; col++) {
			const a = at(col, row);
			const b = at(col + 1, row);
			const c = at(col, row + 1);
			const d = at(col + 1, row + 1);
			if (a >= 0 && a === d && b !== a && c !== a) {
				if (b < 0) labels[row * cols + col + 1] = a;
				else if (c < 0) labels[(row + 1) * cols + col] = a;
			} else if (b >= 0 && b === c && a !== b && d !== b) {
				if (a < 0) labels[row * cols + col] = b;
				else if (d < 0) labels[(row + 1) * cols + col + 1] = b;
			}
		}
	}

	// Cells the fill never reached but that no path from the grid edge can reach
	// are holes inside a part — gaps between provinces or the inside of a shape.
	// Paint them with the surrounding label so no ring is drawn across the land.
	const outside = new Uint8Array(cols * rows);
	{
		const stack = [];
		for (let col = 0; col < cols; col++) {
			for (const row of [0, rows - 1]) {
				const index = row * cols + col;
				if (labels[index] < 0 && !outside[index]) {
					outside[index] = 1;
					stack.push(index);
				}
			}
		}
		for (let row = 0; row < rows; row++) {
			for (const col of [0, cols - 1]) {
				const index = row * cols + col;
				if (labels[index] < 0 && !outside[index]) {
					outside[index] = 1;
					stack.push(index);
				}
			}
		}
		while (stack.length) {
			const index = stack.pop();
			const col = index % cols;
			const row = (index - col) / cols;
			const near = [];
			if (col > 0) near.push(index - 1);
			if (col + 1 < cols) near.push(index + 1);
			if (row > 0) near.push(index - cols);
			if (row + 1 < rows) near.push(index + cols);
			for (const next of near) {
				if (labels[next] < 0 && !outside[next]) {
					outside[next] = 1;
					stack.push(next);
				}
			}
		}
	}
	{
		const queue = [];
		for (let index = 0; index < labels.length; index++) {
			if (labels[index] >= 0 || outside[index]) continue;
			const col = index % cols;
			const row = (index - col) / cols;
			const near = [];
			if (col > 0) near.push(index - 1);
			if (col + 1 < cols) near.push(index + 1);
			if (row > 0) near.push(index - cols);
			if (row + 1 < rows) near.push(index + cols);
			const label = near.map((next) => labels[next]).find((value) => value >= 0);
			if (label !== undefined) {
				labels[index] = label;
				queue.push(index);
			}
		}
		for (let head = 0; head < queue.length; head++) {
			const index = queue[head];
			const col = index % cols;
			const row = (index - col) / cols;
			const near = [];
			if (col > 0) near.push(index - 1);
			if (col + 1 < cols) near.push(index + 1);
			if (row > 0) near.push(index - cols);
			if (row + 1 < rows) near.push(index + cols);
			for (const next of near) {
				if (labels[next] < 0) {
					labels[next] = labels[index];
					queue.push(next);
				}
			}
		}
	}

	const edges = new Map();
	for (let row = 0; row < rows; row++) {
		for (let col = 0; col < cols; col++) {
			const label = at(col, row);
			if (label < 0) continue;
			const push = (fromCol, fromRow, toCol, toRow) => {
				const from = fromCol + ',' + fromRow;
				if (!edges.has(from)) edges.set(from, []);
				edges.get(from).push({
					label,
					from: [x0 + fromCol * cell, y0 + fromRow * cell],
					to: [x0 + toCol * cell, y0 + toRow * cell],
					start: from,
					end: toCol + ',' + toRow
				});
			};
			if (at(col, row - 1) !== label) push(col, row, col + 1, row);
			if (at(col + 1, row) !== label) push(col + 1, row, col + 1, row + 1);
			if (at(col, row + 1) !== label) push(col + 1, row + 1, col, row + 1);
			if (at(col - 1, row) !== label) push(col, row + 1, col, row);
		}
	}

	const rings = groups.map(() => []);
	for (const list of edges.values()) {
		for (const first of list) {
			if (first.used) continue;
			const ring = [];
			let edge = first;
			const start = first.start;
			while (edge && !edge.used) {
				edge.used = true;
				ring.push(edge.from[0], edge.from[1]);
				if (edge.end === start) break;
				const options = (edges.get(edge.end) || []).filter(
					(candidate) => !candidate.used && candidate.label === first.label
				);
				if (!options.length) break;
				let pick = options[0];
				if (options.length > 1) {
					let best = Infinity;
					for (const option of options) {
						const ux = edge.to[0] - edge.from[0];
						const uy = edge.to[1] - edge.from[1];
						const vx = option.to[0] - option.from[0];
						const vy = option.to[1] - option.from[1];
						const angle = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
						if (angle < best) {
							best = angle;
							pick = option;
						}
					}
				}
				edge = pick;
			}
			if (ring.length < 8) continue;
			const closed = ring.concat([ring[0], ring[1]]);
			const slim = simplify(closed, cell * 0.9);
			if (slim.length < 6) continue;
			rings[first.label].push(slim);
		}
	}
	// One- and two-cell blobs are islands smaller than a screen pixel; they only
	// add thousands of rings to the payload. Keep the largest ring of every part
	// regardless, so island countries do not disappear.
	const floor = 4 * cell * cell;
	return rings.map((list) => {
		let biggest = -1;
		let biggestArea = 0;
		const areas = list.map((ring, index) => {
			const area = Math.abs(areaOf([ring]));
			if (area > biggestArea) {
				biggestArea = area;
				biggest = index;
			}
			return area;
		});
		return list
			.filter((ring, index) => index === biggest || areas[index] >= floor)
			.map((ring) => {
				// The wave is added point by point along each edge, which leaves far
				// more points than the draw needs: thinning them against the wave,
				// not against the straight line underneath, keeps the shape and
				// drops most of the cost of every frame.
				// A shape that is already drawn by hand (the merged Middle East) keeps
				// its own line: the wave would move its coast by tens of kilometres
				// and pull it over the neighbours it borders.
				const out = drawn
					? simplify(wobble(ring, cell), Math.max(cell * 1.2, 0.022))
					: simplify(ring, Math.max(cell, 0.012));
				for (let i = 0; i < out.length; i += 2) if (out[i] > 180) out[i] -= 360;
				return out;
			});
	});
}

const threshold = areaOf(GLOBE_COUNTRIES.iran) * MIN_FRACTION;

/** A ring below this is a speck in the sea at globe scale: it is dropped so the
 *  map carries no islands nobody can see or tap. A part that would lose every
 *  ring keeps its largest one, so no part disappears from the data. */
const MIN_RING = 2500;

function keepGround(rings) {
	const kept = rings.filter((ring) => ringArea(ring) >= MIN_RING);
	if (kept.length || !rings.length) return kept;
	return [rings.reduce((big, ring) => (ringArea(ring) > ringArea(big) ? ring : big))];
}

const result = {};
const report = [];

for (const [countryId, provinces] of Object.entries(GLOBE_PROVINCES)) {
	if (!provinces.length) continue;
	const groups = provinces.map((province) => ({
		names: [province.name],
		rings: province.rings.map(unwrap),
		area: areaOf(province.rings)
	}));

	for (;;) {
		const small = groups
			.filter((group) => group.area < threshold)
			.sort((a, b) => a.area - b.area)[0];
		if (!small) break;
		let best = null;
		const mine = new Set();
		for (const ring of small.rings) {
			for (let i = 0; i < ring.length; i += 2) {
				const j = (i + 2) % ring.length;
				mine.add(edgeKey(key(ring[i], ring[i + 1]), key(ring[j], ring[j + 1])));
			}
		}
		for (const other of groups) {
			if (other === small) continue;
			let shared = 0;
			for (const ring of other.rings) {
				for (let i = 0; i < ring.length; i += 2) {
					const j = (i + 2) % ring.length;
					if (mine.has(edgeKey(key(ring[i], ring[i + 1]), key(ring[j], ring[j + 1])))) shared += 1;
				}
			}
			if (!shared) continue;
			// Grow the smallest neighbour, not the biggest: otherwise one central part
			// swallows the whole country and a three-part country comes out as one.
			if (!best || other.area < best.area) best = other;
		}
		if (!best) {
			// An island with no land neighbour joins the nearest part of its country.
			let nearest = null;
			let nearestGap = Infinity;
			for (const other of groups) {
				if (other === small) continue;
				const d = gap(small.rings, other.rings);
				if (d < nearestGap) {
					nearestGap = d;
					nearest = other;
				}
			}
			if (!nearest) break;
			best = nearest;
		}
		best.names.push(...small.names);
		best.rings = best.rings.concat(small.rings);
		best.area += small.area;
		groups.splice(groups.indexOf(small), 1);
	}

	const outlines = dissolve(groups);
	result[countryId] = groups
		.map((group, index) => ({
			name: group.names.length > 1 ? group.names[0] + ' +' + (group.names.length - 1) : group.names[0],
			rings: keepGround(outlines[index])
		}))
		.filter((part) => part.rings.length);
	report.push([countryId, provinces.length, result[countryId].length]);
}

// The Middle East pick is six countries stitched into one shape, so it arrives as
// a handful of rings that overlap each other; drawn as they are, every seam
// between two of them reads as a border through the country. Painting them as one
// group on the same grid traces a single outline with nothing inside it.
{
	const rings = PALESTINE_RINGS.map((ring) => unwrap(ring));
	const outlines = dissolve([{ names: ['palestine'], rings, area: areaOf(rings) }], false);
	result.palestine = [{ name: 'palestine', rings: outlines[0] }].filter((part) => part.rings.length);
	report.push(['palestine', rings.length, result.palestine.length]);
}

// Land nobody can take, sitting alone at the head of the Gulf, reads as a stray
// dot: it joins the part beside it, so that coast is one colour and one tap.
const ABSORB = { qatar: 'saudi-arabia' };

const centreOf = (ring) => {
	let x = 0;
	let y = 0;
	for (let i = 0; i < ring.length; i += 2) {
		x += ring[i];
		y += ring[i + 1];
	}
	return [x / (ring.length / 2), y / (ring.length / 2)];
};

for (const [from, to] of Object.entries(ABSORB)) {
	const parts = result[from];
	const target = result[to];
	if (!parts || !target || !parts.length) continue;
	const at = centreOf(parts.reduce((a, b) => (areaOf(b.rings) > areaOf(a.rings) ? b : a)).rings[0]);
	let best = target[0];
	let bestGap = Infinity;
	for (const part of target) {
		const here = centreOf(part.rings[0]);
		const gap = Math.hypot(here[0] - at[0], here[1] - at[1]);
		if (gap < bestGap) {
			bestGap = gap;
			best = part;
		}
	}
	for (const part of parts) best.rings = best.rings.concat(part.rings);
	console.log(`${from} folded into ${to}: ${parts.length} part(s) -> ${best.name}`);
	delete result[from];
}

const body = Object.entries(result)
	.map(([id, list]) => {
		const items = list
			.map((province) => {
				const rings = province.rings
					.map((ring) => '[' + ring.map((n) => Number(n.toFixed(3))).join(',') + ']')
					.join(',');
				return `\t\t{ name: ${JSON.stringify(province.name)}, rings: [${rings}] }`;
			})
			.join(',\n');
		return `\t${JSON.stringify(id)}: [\n${items}\n\t]`;
	})
	.join(',\n');

const file = `/**
 * Generated by scripts/build-merged-provinces.mjs — do not edit by hand.
 *
 * Real first-level provinces merged into game-sized parts: a province smaller
 * than a third of Iran joins its neighbour, the border the two shared is gone
 * from the outline, and neighbouring parts meet on one line.
 */
import type { ProvinceShape } from './province-data';

export const MERGED_PROVINCES: Readonly<Record<string, readonly ProvinceShape[]>> = {
${body}
};
`;
writeFileSync(join(root, 'src/ui/province-merged.ts'), file);
const total = report.reduce((sum, row) => sum + row[2], 0);
const ringCount = Object.values(result).reduce(
	(sum, list) => sum + list.reduce((n, part) => n + part.rings.length, 0),
	0
);
console.log('parts', total, 'countries', report.length, 'rings', ringCount);
console.log(report.sort((a, b) => b[2] - a[2]).slice(0, 10).map((row) => row.join(':')).join(' '));
