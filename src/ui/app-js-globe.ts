/**
 * The globe: an orthographic relief of the whole world on a canvas, filled by
 * whoever holds each country and cut along its provinces. There is one page in
 * this game and this is it — drag to turn it, pinch or wheel to zoom, tap a part
 * to mark it with a soft white rim. It never turns on its own; only the finger
 * moves it.
 *
 * The only rules that matter here are geometric: points behind the horizon are
 * pulled onto its rim so coastlines never tear, and a tap is resolved by the
 * same rings that were drawn, so what you see is what you hit.
 */
export const APP_JS_GLOBE = String.raw`
var GLOBE = {
	canvas: null,
	ctx: null,
	dpr: 1,
	w: 0,
	h: 0,
	yaw: 52,
	pitch: 20,
	zoom: 1,
	radius: 1,
	cx: 0,
	cy: 0,
	shapes: null,
	provinces: null,
	provinceRings: null,
	provinceLines: null,
	provinceSeams: null,
	provinceCenters: null,
	detail: null,
	fills: {},
	selected: null,
	// The tapped spot in lon/lat, so the action circles ride on the ball itself.
	anchor: null,
	actions: null,
	actionButtons: null,
	actionAt: '',
	glow: 0,
	glowTarget: 0,
	space: null,
	spinX: 0,
	spinY: 0,
	dragging: false,
	// True once the finger has really turned the ball: a tap sets neither this
	// nor the spin, so touching a part no longer blinks the glow off.
	turned: false,
	askedFull: false,
	dirty: true,
	frameSum: 0,
	frameCount: 0,
	lastFrame: 0,
	pending: false
};

var DEG = Math.PI / 180;
var HORIZON = 0.02;
var ZOOM_MIN = 1;
var ZOOM_MAX = 4.2;
var PART_LINE = 'rgba(255,255,255,0.7)';
var LAND_LINE = 'rgba(248,253,255,0.8)';
var LAND_GLOW = 'rgba(150,210,255,0.22)';
var SPIN_DAMP = 0.94;
var STAR_COUNT = 150;

/**
 * The rim of a tapped part, widest and faintest first: width in pixels, then the
 * share of white laid on in that pass. Added up with the lighter blend, three thin
 * rings make one soft glow — the same look as six, at half the fill cost, and with
 * no blurred shadow, which is the slowest thing a canvas can be asked to draw.
 */
var HALO = [
	[7.5, 0.1],
	[4, 0.28],
	[1.9, 0.8]
];

var ALPHA64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';

/** Middle of a province, used to skip drawing the ones on the far side of the ball. */
function centerOf(rings) {
	var ring = rings[0] || [];
	var n = ring.length / 2 || 1;
	var lon = 0;
	var lat = 0;
	for (var i = 0; i < ring.length; i += 2) {
		lon += ring[i];
		lat += ring[i + 1];
	}
	return [lon / n, lat / n];
}

function decodeRing(encoded) {
	var ring = [];
	var prevLon = 0;
	var prevLat = 0;
	var i = 0;
	while (i < encoded.length) {
		var values = [];
		for (var k = 0; k < 2; k++) {
			var v = 0;
			var shift = 0;
			for (;;) {
				var nibble = ALPHA64.indexOf(encoded[i++]);
				if (nibble < 0) return ring;
				v += (nibble & 31) * Math.pow(2, shift);
				if ((nibble & 32) === 0) break;
				shift += 5;
			}
			var mag = Math.floor(v / 2);
			values.push(v % 2 === 1 ? -mag : mag);
		}
		prevLon += values[0];
		prevLat += values[1];
		ring.push(prevLon / 100, prevLat / 100);
	}
	return ring;
}

function hueOf(text) {
	var hash = 0;
	for (var i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 360;
	return hash;
}

function colourOf(country) {
	if (!country) return 'hsl(210 13% 19%)';
	if (!country.ownerId) return 'hsl(210 18% 36%)';
	// Owner colours come from a hash. A hue on a country the size of Russia or
	// Canada paints the whole visible ball that one colour as it turns into view,
	// so the violet band is pushed round to green and saturation is kept modest:
	// bright enough to read as lit ground, never as a flat sheet of colour.
	var hue = hueOf(country.ownerId);
	if (hue >= 235 && hue <= 310) hue = 130 + ((hue - 235) % 40);
	return 'hsl(' + hue + ' 42% 50%)';
}

function refreshGlobeColours() {
	GLOBE.fills = {};
	for (var i = 0; i < STATE.countries.length; i++) {
		var country = STATE.countries[i];
		GLOBE.fills[country.id] = colourOf(country);
	}
	GLOBE.dirty = true;
}

function project(lon, lat) {
	var lam = (lon - GLOBE.yaw) * DEG;
	var phi = lat * DEG;
	var phi0 = GLOBE.pitch * DEG;
	var cosPhi = Math.cos(phi);
	var sinPhi = Math.sin(phi);
	var cosLam = Math.cos(lam);
	var x = cosPhi * Math.sin(lam);
	var y = Math.cos(phi0) * sinPhi - Math.sin(phi0) * cosPhi * cosLam;
	var z = Math.sin(phi0) * sinPhi + Math.cos(phi0) * cosPhi * cosLam;
	if (z < HORIZON) {
		var len = Math.sqrt(x * x + y * y) || 1e-6;
		var keep = Math.sqrt(1 - HORIZON * HORIZON) / len;
		x *= keep;
		y *= keep;
		z = HORIZON;
	}
	var scale = GLOBE.radius * GLOBE.zoom;
	return [GLOBE.cx + x * scale, GLOBE.cy - y * scale, z];
}

/**
 * Where one ring lands on the screen this frame. Each ring is painted in up to
 * four passes — fill, seam, glow, coast — and the trigonometry behind every
 * point is the same each time, so it is worked out once and kept for the frame.
 */
var ringCache = new Map();

function projectRing(ring) {
	var hit = ringCache.get(ring);
	if (hit) return hit;
	var out = new Array(ring.length);
	var near = false;
	for (var i = 0; i < ring.length; i += 2) {
		var point = project(ring[i], ring[i + 1]);
		out[i] = point[0];
		out[i + 1] = point[1];
		if (!near && point[2] > HORIZON + 0.001) near = true;
	}
	var entry = { p: out, near: near };
	ringCache.set(ring, entry);
	return entry;
}

/** True when a spot on the ball is on the near side, so its outline is worth drawing. */
function provinceFacing(center) {
	var lam = (center[0] - GLOBE.yaw) * DEG;
	var phi = center[1] * DEG;
	var phi0 = GLOBE.pitch * DEG;
	var z = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lam);
	return z > -0.06;
}

/**
 * The most pixels one frame may paint. A phone at density 2 lands well under it; a
 * desktop window on a scaled display would otherwise ask for four million pixels a
 * frame, and filling the ball that big is most of the cost of a turn.
 */
var PIXEL_BUDGET = 3000000;

function fitCanvas(cap) {
	var canvas = GLOBE.canvas;
	if (!canvas) return;
	var rect = canvas.getBoundingClientRect();
	// One density for the whole run: the screen's own, capped so a cheap phone is
	// not asked for more pixels than it can paint each frame. The ball is a few
	// hundred thousand pixels wide at most; a fixed density keeps every frame the
	// same cost, which is what keeps the turn smooth.
	var w = Math.max(1, Math.round(rect.width));
	var h = Math.max(1, Math.round(rect.height));
	var room = Math.sqrt(PIXEL_BUDGET / (w * h));
	var dpr = Math.max(1, Math.min(cap || 2, window.devicePixelRatio || 1, room));
	GLOBE.dpr = dpr;
	GLOBE.w = w;
	GLOBE.h = h;
	canvas.width = Math.round(GLOBE.w * dpr);
	canvas.height = Math.round(GLOBE.h * dpr);
	GLOBE.cx = GLOBE.w / 2;
	GLOBE.cy = GLOBE.h / 2;
	GLOBE.radius = Math.min(GLOBE.w, GLOBE.h) * 0.46;
	buildSpace();
	GLOBE.dirty = true;
}

/** The three gradients the ball is painted with, rebuilt only when its size changes. */
var shades = { key: '', halo: null, sea: null, light: null };

function ballGradients(r) {
	var key = GLOBE.cx + '|' + GLOBE.cy + '|' + r;
	if (shades.key === key) return shades;
	var ctx = GLOBE.ctx;
	// The air seen edge-on: a wide blue halo that fades into space before it reaches
	// the ground, so the ball sits in light rather than on a flat circle.
	var halo = ctx.createRadialGradient(GLOBE.cx, GLOBE.cy, r * 0.93, GLOBE.cx, GLOBE.cy, r * 1.5);
	halo.addColorStop(0, 'rgba(78,158,255,0.36)');
	halo.addColorStop(0.18, 'rgba(58,128,235,0.18)');
	halo.addColorStop(0.55, 'rgba(36,88,190,0.06)');
	halo.addColorStop(1, 'rgba(24,60,150,0)');

	var sea = ctx.createRadialGradient(GLOBE.cx - r * 0.3, GLOBE.cy - r * 0.34, r * 0.05, GLOBE.cx, GLOBE.cy, r * 1.02);
	sea.addColorStop(0, '#1d5889');
	sea.addColorStop(0.45, '#113a5c');
	sea.addColorStop(0.8, '#0a2137');
	sea.addColorStop(1, '#061424');

	// The curve of the ball over its own ground: lit from the upper left, going dark
	// towards the far limb.
	var light = ctx.createRadialGradient(
		GLOBE.cx - r * 0.42,
		GLOBE.cy - r * 0.46,
		r * 0.05,
		GLOBE.cx - r * 0.2,
		GLOBE.cy - r * 0.22,
		r * 1.5
	);
	light.addColorStop(0, 'rgba(255,255,255,0.22)');
	light.addColorStop(0.32, 'rgba(255,255,255,0.08)');
	light.addColorStop(0.62, 'rgba(2,8,18,0.04)');
	light.addColorStop(0.86, 'rgba(2,7,16,0.3)');
	light.addColorStop(1, 'rgba(1,4,10,0.62)');

	shades.key = key;
	shades.halo = halo;
	shades.sea = sea;
	shades.light = light;
	return shades;
}

function drawSphere(ctx) {
	var r = GLOBE.radius * GLOBE.zoom;
	var ball = ballGradients(r);
	ctx.fillStyle = ball.halo;
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r * 1.5, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = ball.sea;
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.fill();
}

/**
 * Space behind the ball: a deep blue-black with a faint band of light and a scatter
 * of stars. It is painted once into its own canvas and blitted, so a turn of the
 * globe never costs hundreds of dots.
 */
function buildSpace() {
	var canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(GLOBE.w * GLOBE.dpr));
	canvas.height = Math.max(1, Math.round(GLOBE.h * GLOBE.dpr));
	var ctx = canvas.getContext('2d');
	ctx.setTransform(GLOBE.dpr, 0, 0, GLOBE.dpr, 0, 0);
	var w = GLOBE.w;
	var h = GLOBE.h;
	var deep = ctx.createLinearGradient(0, 0, 0, h);
	deep.addColorStop(0, '#0b1526');
	deep.addColorStop(0.45, '#060c18');
	deep.addColorStop(1, '#030610');
	ctx.fillStyle = deep;
	ctx.fillRect(0, 0, w, h);

	var seed = 20261213;
	var rand = function () {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
	for (var i = 0; i < STAR_COUNT; i++) {
		var x = rand() * w;
		var y = rand() * h;
		var size = 0.4 + rand() * 1.1;
		var alpha = 0.16 + rand() * 0.6;
		var tint = rand();
		ctx.fillStyle =
			tint > 0.86
				? 'rgba(190,220,255,' + alpha + ')'
				: tint > 0.7
					? 'rgba(255,236,214,' + alpha + ')'
					: 'rgba(232,242,255,' + alpha + ')';
		ctx.beginPath();
		ctx.arc(x, y, size, 0, Math.PI * 2);
		ctx.fill();
		if (size > 1.25) {
			var spark = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
			spark.addColorStop(0, 'rgba(226,240,255,' + alpha * 0.4 + ')');
			spark.addColorStop(1, 'rgba(226,240,255,0)');
			ctx.fillStyle = spark;
			ctx.beginPath();
			ctx.arc(x, y, size * 4, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	GLOBE.space = canvas;
}

/**
 * The curve of the ball over its own ground: lit from the upper left, going dark
 * towards the far limb. Painted over the countries with a wide, soft gradient so
 * even a flat fill reads as a sphere.
 */
function drawShade(ctx) {
	var r = GLOBE.radius * GLOBE.zoom;
	ctx.fillStyle = ballGradients(r).light;
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.fill();
}

/** The bright edge where the air catches the light, just inside the halo. */
function drawLimb(ctx) {
	var r = GLOBE.radius * GLOBE.zoom;
	ctx.save();
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r - 0.6, 0, Math.PI * 2);
	ctx.lineWidth = 1.6;
	ctx.strokeStyle = 'rgba(198,235,255,0.62)';
	ctx.stroke();
	ctx.restore();
}

function pathRings(ctx, rings) {
	ctx.beginPath();
	appendRings(ctx, rings);
}

/**
 * The same rings added to the path already open, so one stroke covers them all.
 * The target is the canvas context or a Path2D, so one country is drawn once and
 * then filled and stroked as many times as it needs without tracing it again.
 */
function appendRings(target, rings) {
	// A ring that holds two far-apart pieces (French Guiana beside France, an island
	// across the ocean) would be joined by a straight line drawn over the sea, so a
	// jump this big starts a new piece instead.
	var jump = (GLOBE.radius * GLOBE.zoom * 0.5) ** 2;
	for (var r = 0; r < rings.length; r++) {
		var ring = projectRing(rings[r]).p;
		var lastX = 0;
		var lastY = 0;
		var has = false;
		for (var i = 0; i < ring.length; i += 2) {
			var x = ring[i];
			var y = ring[i + 1];
			if (!has) target.moveTo(x, y);
			else {
				var dx = x - lastX;
				var dy = y - lastY;
				if (dx * dx + dy * dy > jump) target.moveTo(x, y);
				else target.lineTo(x, y);
			}
			lastX = x;
			lastY = y;
			has = true;
		}
		target.closePath();
	}
}

/** The same rings as one kept path, which can be filled and stroked many times. */
function ringPath(rings) {
	var path = new Path2D();
	appendRings(path, rings);
	return path;
}

/** True when any ring of this shape is on the near side and so worth painting. */
function shapesNear(rings) {
	for (var i = 0; i < rings.length; i++) if (projectRing(rings[i]).near) return true;
	return false;
}

/** Open polylines, so a border stops where it leaves the coast instead of closing. */
function pathLines(ctx, lines) {
	ctx.beginPath();
	var jump = (GLOBE.radius * GLOBE.zoom * 0.5) ** 2;
	for (var l = 0; l < lines.length; l++) {
		var line = projectRing(lines[l]).p;
		var lastX = 0;
		var lastY = 0;
		var has = false;
		for (var i = 0; i < line.length; i += 2) {
			var x = line[i];
			var y = line[i + 1];
			if (!has) ctx.moveTo(x, y);
			else {
				var dx = x - lastX;
				var dy = y - lastY;
				if (dx * dx + dy * dy > jump) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			lastX = x;
			lastY = y;
			has = true;
		}
	}
}

function drawCountries(ctx) {
	var shapes = GLOBE.shapes;
	if (!shapes) return;
	var groups = GLOBE.provinceRings;
	var coasts = new Path2D();
	for (var id in shapes) {
		var country = STATE.byId[id];
		var fill = GLOBE.fills[id] || colourOf(country);
		// The provinces carry a far finer coastline than the shipped country
		// outline, so the land is painted from them: otherwise the coarse
		// silhouette shows past the fine lines and the divisions look wrong.
		var detail = GLOBE.detail && GLOBE.detail[id];
		var list = groups && groups[id];
		var centers = GLOBE.provinceCenters && GLOBE.provinceCenters[id];
		// Only the parts facing the viewer are painted. A ring behind the horizon is
		// flattened onto the rim by the projection, and filling such a ring spans the
		// whole disc: that is what turned the entire ball one country's colour as it
		// rotated away.
		var outline = detail && detail.length ? detail : shapes[id];
		if (centers && list && list.length) {
			// Each entry of list is one part and holds that part's rings, so the rings
			// of the parts facing the viewer are gathered into one flat list for the
			// fill. A part behind the horizon is left out: the projection flattens it
			// onto the rim, and filling it spans the whole disc.
			var nearRings = [];
			for (var i = 0; i < list.length; i++) {
				if (!provinceFacing(centers[i])) continue;
				var partRings = list[i];
				for (var k = 0; k < partRings.length; k++) nearRings.push(partRings[k]);
			}
			if (!nearRings.length) continue;
			outline = nearRings;
		}
		if (!shapesNear(outline)) continue;
		// One traced path per country, kept so the fill, the seam and the province
		// line are all drawn from it: tracing the same thirty thousand points three
		// times a frame was most of what made a turn stutter.
		var path = ringPath(outline);
		ctx.fillStyle = fill;
		ctx.fill(path, 'nonzero');
		// Painting the seam in the same colour keeps the hundreds of rings that
		// make up one country from reading as separate pieces.
		ctx.strokeStyle = fill;
		ctx.lineWidth = 1;
		ctx.stroke(path);
		coasts.addPath(path);
		if (list && list.length > 1) {
			// Every province is closed all the way round in a thin white line: it runs
			// along the coast and back over the border, so each one reads as a whole
			// shape. Neighbours share that line, so their rims meet instead of leaving a
			// gap. The facing provinces are already the path traced above, so the same
			// path is stroked again in the line colour.
			ctx.lineJoin = 'round';
			ctx.lineCap = 'round';
			ctx.strokeStyle = PART_LINE;
			ctx.lineWidth = 1.15;
			ctx.stroke(path);
		}
	}
	drawCoasts(ctx, coasts);
	drawSelection(ctx);
}

/** The coast of the whole world in one path: one stroke instead of forty. */
function drawCoasts(ctx, coasts) {
	ctx.lineJoin = 'round';
	ctx.lineCap = 'round';
	// While the ball is being turned the white halo is left off: it is a second pass
	// over every point, and at speed it only smears.
	if (!GLOBE.moving) {
		ctx.strokeStyle = LAND_GLOW;
		ctx.lineWidth = 3.4;
		ctx.stroke(coasts);
	}
	ctx.strokeStyle = LAND_LINE;
	ctx.lineWidth = 0.95;
	ctx.stroke(coasts);
}

/**
 * The chosen part's size on screen, its narrow side: a small or skinny part gets a
 * tighter rim so the glow frames it instead of swallowing it.
 */
function partSpan(rings) {
	var minX = Infinity;
	var minY = Infinity;
	var maxX = -Infinity;
	var maxY = -Infinity;
	for (var r = 0; r < rings.length; r++) {
		var ring = projectRing(rings[r]).p;
		for (var i = 0; i < ring.length; i += 2) {
			if (ring[i] < minX) minX = ring[i];
			if (ring[i] > maxX) maxX = ring[i];
			if (ring[i + 1] < minY) minY = ring[i + 1];
			if (ring[i + 1] > maxY) maxY = ring[i + 1];
		}
	}
	return Math.min(maxX - minX, maxY - minY);
}

/**
 * The tapped part, marked with a soft white rim and nothing else: no colour shift, so
 * the map still reads as the map. The rim is drawn in layers of white — widest and
 * faintest first, then a burning core — under wide shadows, so a tap leaves the part
 * outlined in phosphor that soaks into the ground beside it.
 */
function drawSelection(ctx) {
	var chosen = GLOBE.selected;
	if (!chosen || GLOBE.glow <= 0.02) return;
	var list = GLOBE.provinceRings && GLOBE.provinceRings[chosen.country];
	var rings = list && list[chosen.index];
	if (!rings) return;
	var glow = GLOBE.glow;
	var fit = Math.max(0.3, Math.min(1, (partSpan(rings) * 0.24) / 17));
	var seams = GLOBE.provinceLines && GLOBE.provinceLines[chosen.country];
	var edges = seams && seams[chosen.index];
	ctx.save();
	ctx.lineJoin = 'round';
	ctx.lineCap = 'round';
	pathRings(ctx, rings);
	ctx.fillStyle = 'rgba(240,252,255,' + 0.06 * glow + ')';
	ctx.fill('nonzero');
	ctx.globalCompositeOperation = 'lighter';
	for (var layer = 0; layer < HALO.length; layer++) {
		// The widest, faintest layer is the most expensive stroke on the frame; while
		// the ball is turning it is dropped, which is the difference between a smooth
		// turn and a stuttering one on a phone.
		if (layer === 0 && GLOBE.moving) continue;
		var width = HALO[layer][0] * fit;
		var alpha = HALO[layer][1];
		ctx.lineWidth = width;
		ctx.strokeStyle = 'rgba(238,253,255,' + alpha * glow + ')';
		pathRings(ctx, rings);
		ctx.stroke();
	}
	ctx.restore();
	if (edges && edges.length) {
		var edgeGlow = [0.2, 0.85];
		var edgeWidth = [2.8, 1.3];
		ctx.save();
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		ctx.globalCompositeOperation = 'lighter';
		for (var edge = 0; edge < 2; edge++) {
			ctx.lineWidth = edgeWidth[edge];
			ctx.strokeStyle = 'rgba(246,255,255,' + edgeGlow[edge] * glow + ')';
			pathLines(ctx, edges);
			ctx.stroke();
		}
		ctx.restore();
	}
}

function render() {
	var canvas = GLOBE.canvas;
	var ctx = GLOBE.ctx;
	if (!canvas || !ctx) return;
	var gap = GLOBE.glowTarget - GLOBE.glow;
	if (Math.abs(gap) > 0.004) {
		GLOBE.glow += gap * 0.18;
		GLOBE.dirty = true;
	} else if (gap !== 0) {
		GLOBE.glow = GLOBE.glowTarget;
		GLOBE.dirty = true;
	}
	if (!GLOBE.dirty) return;
	GLOBE.dirty = false;
	ringCache.clear();
	ctx.setTransform(GLOBE.dpr, 0, 0, GLOBE.dpr, 0, 0);
	// The starfield covers every pixel of the canvas, so it is the clear: wiping the
	// surface first only costs a full pass over the buffer.
	if (GLOBE.space) ctx.drawImage(GLOBE.space, 0, 0, GLOBE.w, GLOBE.h);
	else ctx.clearRect(0, 0, GLOBE.w, GLOBE.h);

	var r = GLOBE.radius * GLOBE.zoom;
	drawSphere(ctx);

	ctx.save();
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.clip();
	drawCountries(ctx);
	drawShade(ctx);
	ctx.restore();

	drawLimb(ctx);
}

function loop() {
	// A flick keeps the ball turning after the finger leaves, slowing like a heavy
	// object — the feel the game has — instead of stopping dead under the thumb.
	if (!GLOBE.dragging) {
		var spinX = GLOBE.spinX;
		var spinY = GLOBE.spinY;
		if (Math.abs(spinX) > 0.04 || Math.abs(spinY) > 0.04) {
			GLOBE.yaw += spinX;
			GLOBE.pitch = Math.max(-70, Math.min(70, GLOBE.pitch + spinY));
			GLOBE.spinX = spinX * SPIN_DAMP;
			GLOBE.spinY = spinY * SPIN_DAMP;
			GLOBE.dirty = true;
		} else {
			GLOBE.spinX = 0;
			GLOBE.spinY = 0;
		}
	}
	// While the ball is under a finger or still coasting, the wide glow strokes and
	// the shading are dropped so the turn stays smooth; the moment it settles they
	// come back in one full frame.
	var moving = (GLOBE.dragging && GLOBE.turned) || GLOBE.spinY !== 0 || GLOBE.spinX !== 0;
	if (moving !== GLOBE.moving) {
		GLOBE.moving = moving;
		GLOBE.dirty = true;
	}
	render();
	placeActions();
	// A phone that cannot paint this density while the ball turns gets one step down,
	// measured over the first stretch of real turning and only ever lowered, so the
	// picture never flickers between two densities.
	if (moving) {
		var now = performance.now();
		if (GLOBE.lastFrame) {
			var dt = now - GLOBE.lastFrame;
			if (dt > 0 && dt < 200) {
				GLOBE.frameSum += dt;
				GLOBE.frameCount++;
			}
		}
		GLOBE.lastFrame = now;
		if (GLOBE.frameCount >= 45) {
			// One-way only: a machine that cannot keep up is asked for fewer pixels,
			// never more, so the resolution never flickers between two values mid-turn.
			if (GLOBE.frameSum / GLOBE.frameCount > 24 && GLOBE.dpr > 1.05) {
				fitCanvas(Math.max(1, GLOBE.dpr - 0.4));
			}
			GLOBE.frameCount = 0;
			GLOBE.frameSum = 0;
		}
	} else {
		GLOBE.lastFrame = 0;
	}
	window.requestAnimationFrame(loop);
}

/**
 * On a phone the page goes truly full screen and turns the phone to landscape, so the
 * ball is the whole screen and never sits under a browser bar. Both calls need the
 * finger that started them; anything that refuses (an older browser, a desktop) is
 * simply skipped and the page stays as it is.
 */
function goFullscreen() {
	if (GLOBE.askedFull) return;
	GLOBE.askedFull = true;
	if (!window.matchMedia('(pointer: coarse)').matches) return;
	lockLandscape();
	var root = document.documentElement;
	if (!document.fullscreenElement && root.requestFullscreen) {
		root
			.requestFullscreen({ navigationUI: 'hide' })
			.then(lockLandscape)
			.catch(function () {});
	}
}

function lockLandscape() {
	try {
		if (window.screen && screen.orientation && screen.orientation.lock) {
			var locking = screen.orientation.lock('landscape');
			if (locking && locking.catch) locking.catch(function () {});
		}
	} catch (error) {}
}

function pointInRing(ring, x, y) {
	var inside = false;
	var n = ring.length / 2;
	for (var i = 0, j = n - 1; i < n; j = i++) {
		var xi = ring[i * 2];
		var yi = ring[i * 2 + 1];
		var xj = ring[j * 2];
		var yj = ring[j * 2 + 1];
		if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

/** A ring laid on the screen, or null when all of it is behind the horizon. */
function screenRing(ring) {
	var screen = [];
	var visible = false;
	for (var i = 0; i < ring.length; i += 2) {
		var point = project(ring[i], ring[i + 1]);
		screen.push(point[0], point[1]);
		if (point[2] > 0.1) visible = true;
	}
	return visible ? screen : null;
}

function hitTest(px, py) {
	var shapes = GLOBE.shapes;
	if (!shapes) return null;
	for (var id in shapes) {
		var rings = shapes[id];
		for (var r = 0; r < rings.length; r++) {
			var screen = screenRing(rings[r]);
			if (screen && pointInRing(screen, px, py)) return id;
		}
	}
	return null;
}

/** The part under the finger. The parts carry a finer outline than the shipped
 *  country shapes, so they are tested first: a strip or a small piece the coarse
 *  silhouette cuts off is still the part you are touching, not empty sea. */
function pickProvince(px, py) {
	var groups = GLOBE.provinceRings;
	if (groups) {
		for (var id in groups) {
			var list = groups[id];
			for (var p = 0; p < list.length; p++) {
				var rings = list[p];
				for (var r = 0; r < rings.length; r++) {
					var screen = screenRing(rings[r]);
					if (screen && pointInRing(screen, px, py)) return { country: id, index: p };
				}
			}
		}
	}
	var id2 = hitTest(px, py);
	return id2 ? { country: id2, index: 0 } : null;
}

/**
 * The four circles First Strike puts on a land you tap. They hang on the point of
 * the ball the finger left, so turning the globe carries them with it and they
 * slide over the horizon with the part they belong to.
 */
var ACTIONS = [
	{ key: 'attack', label: 'حمله', icon: 'M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2' },
	{ key: 'defend', label: 'دفاع', icon: 'M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z' },
	{ key: 'expand', label: 'گسترش', icon: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7' },
	{ key: 'research', label: 'تحقیق', icon: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3' }
];

/** Back from a spot on the screen to a point of the earth, or null off the ball. */
function unproject(px, py) {
	var scale = GLOBE.radius * GLOBE.zoom;
	if (!scale) return null;
	var x = (px - GLOBE.cx) / scale;
	var y = (GLOBE.cy - py) / scale;
	var flat = x * x + y * y;
	if (flat > 1) return null;
	var z = Math.sqrt(1 - flat);
	var phi0 = GLOBE.pitch * DEG;
	var sinPhi = z * Math.sin(phi0) + y * Math.cos(phi0);
	if (sinPhi > 1) sinPhi = 1;
	if (sinPhi < -1) sinPhi = -1;
	var lam = Math.atan2(x, z * Math.cos(phi0) - y * Math.sin(phi0));
	return [GLOBE.yaw + lam / DEG, Math.asin(sinPhi) / DEG];
}

/** One size for the circles and one reach for the fan, both tighter on a phone. */
function layoutActions() {
	var box = GLOBE.actions;
	var buttons = GLOBE.actionButtons;
	if (!box || !buttons) return;
	var small = Math.min(GLOBE.w || 0, GLOBE.h || 0) || 390;
	var size = Math.max(42, Math.min(56, Math.round(small * 0.075)));
	var reach = Math.max(64, Math.min(96, Math.round(small * 0.17)));
	box.style.setProperty('--action-size', size + 'px');
	for (var i = 0; i < ACTIONS.length; i++) {
		var angle = (156 - i * 44) * DEG;
		buttons[ACTIONS[i].key].style.transform =
			'translate(' + (Math.cos(angle) * reach).toFixed(1) + 'px,' + (-Math.sin(angle) * reach).toFixed(1) + 'px)';
	}
}

function buildActions() {
	if (GLOBE.actionButtons || !GLOBE.actions) return;
	var buttons = {};
	for (var i = 0; i < ACTIONS.length; i++) {
		var spec = ACTIONS[i];
		var button = document.createElement('button');
		button.type = 'button';
		button.className = 'action' + (spec.key === 'expand' ? ' action--primary' : ' is-soon');
		// A drawn mark and no words: the four circles stay the same size on a phone
		// and a desktop, and the label lives only in aria-label for a screen reader.
		button.innerHTML =
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
			'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
			spec.icon +
			'"/></svg>';
		button.dataset.action = spec.key;
		button.setAttribute('aria-label', spec.label);
		if (spec.key === 'expand') {
			button.title = 'گسترش به این سرزمین';
		} else {
			button.title = 'هنوز فعال نیست';
		}
		buttons[spec.key] = button;
		GLOBE.actions.appendChild(button);
	}
	GLOBE.actionButtons = buttons;
	for (var key in buttons) {
		buttons[key].addEventListener('click', function (event) {
			event.stopPropagation();
			pressAction(this.getAttribute('aria-label'), this.dataset.action);
		});
	}
	layoutActions();
}

/** The circles are live only while the part they belong to is on the near side. */
function placeActions() {
	var box = GLOBE.actions;
	if (!box || !GLOBE.anchor) return;
	var point = project(GLOBE.anchor[0], GLOBE.anchor[1]);
	var front = point[2] > 0.14;
	if (!front) {
		if (!box.hidden) box.hidden = true;
		GLOBE.actionAt = '';
		return;
	}
	if (box.hidden) box.hidden = false;
	var at = point[0].toFixed(1) + ',' + point[1].toFixed(1);
	if (at === GLOBE.actionAt) return;
	GLOBE.actionAt = at;
	box.style.transform = 'translate(' + point[0].toFixed(1) + 'px,' + point[1].toFixed(1) + 'px)';
}

function showActions(countryId, index, point) {
	buildActions();
	if (!GLOBE.actions) return;
	var spot = point ? unproject(point[0], point[1]) : null;
	if (!spot) {
		var centres = GLOBE.provinceCenters && GLOBE.provinceCenters[countryId];
		spot = centres && centres[index] ? centres[index] : null;
	}
	GLOBE.anchor = spot;
	GLOBE.actionAt = '';
	refreshActionState();
	placeActions();
}

/** Only "expand" has a rule behind it: the country is still free to be taken. */
function refreshActionState() {
	var buttons = GLOBE.actionButtons;
	var chosen = GLOBE.selected;
	if (!buttons || !chosen) return;
	var country = STATE.byId[chosen.country];
	var free = !!country && !country.ownerId;
	// Kept pressable even when the land is taken: a disabled circle answers nothing,
	// and on a phone the title under it is never shown. Pressing it says why in a
	// toast instead.
	buttons.expand.title = free ? 'گسترش به این سرزمین' : country ? 'این سرزمین مالک دارد' : 'این سرزمین را نمی‌توان گرفت';
}

function pressAction(label, key) {
	var chosen = GLOBE.selected;
	if (!chosen) return;
	if (key !== 'expand') {
		toast('«' + label + '» هنوز فعال نیست');
		return;
	}
	var country = STATE.byId[chosen.country];
	if (!country) {
		toast('این سرزمین را نمی‌توان گرفت');
		return;
	}
	if (country.ownerId) {
		toast('این سرزمین مالک دارد');
		return;
	}
	var button = GLOBE.actionButtons.expand;
	// Held only while the request is in flight, so a second tap cannot send a second
	// claim; released again whatever the answer.
	button.disabled = true;
	api('/api/world/claim', { method: 'POST', body: { countryId: chosen.country } })
		.then(function () {
			toast('گسترش انجام شد');
			return loadWorld();
		})
		.then(refreshActionState)
		.catch(function (error) {
			toast(message(error));
			refreshActionState();
		})
		.then(function () {
			button.disabled = false;
		});
}

function selectProvince(countryId, index, point) {
	if (!countryId) {
		GLOBE.selected = null;
		GLOBE.glowTarget = 0;
		GLOBE.anchor = null;
		if (GLOBE.actions) GLOBE.actions.hidden = true;
	} else {
		GLOBE.selected = { country: countryId, index: index };
		GLOBE.glowTarget = 1;
		showActions(countryId, index, point);
	}
	GLOBE.dirty = true;
}

function bindGlobeInput() {
	var canvas = GLOBE.canvas;
	var pointers = {};
	var dragging = false;
	var moved = 0;
	var last = { x: 0, y: 0 };
	var pinchStart = 0;
	var zoomStart = 1;

	function activeCount() {
		var n = 0;
		for (var key in pointers) if (pointers[key]) n++;
		return n;
	}

	function distance() {
		var keys = Object.keys(pointers);
		if (keys.length < 2) return 0;
		var a = pointers[keys[0]];
		var b = pointers[keys[1]];
		return Math.hypot(a.x - b.x, a.y - b.y);
	}

	canvas.addEventListener('pointerdown', function (event) {
		goFullscreen();
		canvas.setPointerCapture(event.pointerId);
		pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
		if (activeCount() === 1) {
			dragging = true;
			GLOBE.dragging = true;
			GLOBE.turned = false;
			GLOBE.spinX = 0;
			GLOBE.spinY = 0;
			moved = 0;
			last.x = event.clientX;
			last.y = event.clientY;
			canvas.classList.add('is-dragging');
		} else if (activeCount() === 2) {
			pinchStart = distance();
			zoomStart = GLOBE.zoom;
			dragging = false;
		}
	});

	canvas.addEventListener('pointermove', function (event) {
		if (!pointers[event.pointerId]) return;
		pointers[event.pointerId] = { x: event.clientX, y: event.clientY };

		if (activeCount() >= 2 && pinchStart > 0) {
			var scale = distance() / pinchStart;
			GLOBE.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomStart * scale));
			GLOBE.dirty = true;
			return;
		}
		if (!dragging) return;
		var dx = event.clientX - last.x;
		var dy = event.clientY - last.y;
		last.x = event.clientX;
		last.y = event.clientY;
		moved += Math.abs(dx) + Math.abs(dy);
		if (moved < 8) return;
		GLOBE.turned = true;
		GLOBE.yaw -= dx * 0.3;
		GLOBE.pitch = Math.max(-70, Math.min(70, GLOBE.pitch + dy * 0.22));
		GLOBE.spinX = -dx * 0.3;
		GLOBE.spinY = dy * 0.22;
		GLOBE.dirty = true;
	});

	function release(event) {
		delete pointers[event.pointerId];
		if (activeCount() < 2) pinchStart = 0;
		if (activeCount() === 0) {
			canvas.classList.remove('is-dragging');
			GLOBE.dragging = false;
			if (dragging && moved < 10) {
				GLOBE.spinX = 0;
				GLOBE.spinY = 0;
				var rect = canvas.getBoundingClientRect();
				var spot = [event.clientX - rect.left, event.clientY - rect.top];
				var at = pickProvince(spot[0], spot[1]);
				selectProvince(at ? at.country : null, at ? at.index : 0, at ? spot : null);
			}
			GLOBE.turned = false;
			dragging = false;
		}
	}

	canvas.addEventListener('pointerup', release);
	canvas.addEventListener('pointercancel', release);

	canvas.addEventListener('wheel', function (event) {
		event.preventDefault();
		var factor = event.deltaY > 0 ? 0.92 : 1.08;
		GLOBE.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, GLOBE.zoom * factor));
		GLOBE.dirty = true;
	}, { passive: false });
}

function enterGlobe() {
	if (!GLOBE.canvas) {
		GLOBE.canvas = el('globe');
		GLOBE.ctx = GLOBE.canvas.getContext('2d');
	}
	GLOBE.actions = el('actions');
	fitCanvas();
	bindGlobeInput();
	window.requestAnimationFrame(loop);

	if (!STATE.geometry) {
		api('/api/globe?v=23').then(function (data) {
			STATE.geometry = data;
			GLOBE.shapes = data.countries || {};
			GLOBE.provinces = data.provinces || {};
			GLOBE.provinceRings = {};
			GLOBE.provinceLines = {};
			GLOBE.provinceSeams = {};
			GLOBE.provinceCenters = {};
			for (var id in GLOBE.provinces) {
				GLOBE.provinceRings[id] = GLOBE.provinces[id].map(function (province) {
					return province.rings.map(decodeRing);
				});
				GLOBE.provinceCenters[id] = GLOBE.provinceRings[id].map(centerOf);
				GLOBE.provinceLines[id] = GLOBE.provinces[id].map(function (province) {
					return (province.lines || []).map(decodeRing);
				});
			}
			GLOBE.detail = {};
			for (var flat in GLOBE.provinceRings) {
				var combined = [];
				var parts = GLOBE.provinceRings[flat];
				for (var piece = 0; piece < parts.length; piece++) {
					for (var ring = 0; ring < parts[piece].length; ring++) combined.push(parts[piece][ring]);
				}
				GLOBE.detail[flat] = combined;
			}
			for (var country in data.seams || {}) {
				GLOBE.provinceSeams[country] = data.seams[country].map(decodeRing);
			}
			refreshGlobeColours();
			GLOBE.dirty = true;
		}).catch(function (error) { toast(message(error)); });
	} else {
		refreshGlobeColours();
	}
}

window.addEventListener('resize', function () {
	fitCanvas();
	layoutActions();
});

window.addEventListener('orientationchange', function () {
	setTimeout(function () {
		fitCanvas();
		layoutActions();
		placeActions();
	}, 200);
});
`;
