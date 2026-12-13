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
	fills: {},
	selected: null,
	glow: 0,
	glowTarget: 0,
	dirty: true,
	pending: false
};

var DEG = Math.PI / 180;
var HORIZON = 0.02;
var ZOOM_MIN = 1;
var ZOOM_MAX = 5;
var PART_LINE = 'rgba(233,247,255,0.6)';
var PART_GLOW = 'rgba(198,232,255,0.11)';

/**
 * The rim of a tapped part, widest and faintest first: width in pixels, then the
 * share of white laid on in that pass. Added up with the lighter blend, five thin
 * rings make one soft glow, brightest at the edge and fading into the ground.
 */
var HALO = [
	[19, 0.05],
	[12, 0.09],
	[7.6, 0.16],
	[4.6, 0.27],
	[2.7, 0.5],
	[1.5, 1]
];

var ALPHA64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';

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
	if (!country.ownerId) return 'hsl(210 20% 26%)';
	var hue = hueOf(country.ownerId);
	return 'hsl(' + hue + ' 62% 46%)';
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

function fitCanvas() {
	var canvas = GLOBE.canvas;
	if (!canvas) return;
	var rect = canvas.getBoundingClientRect();
	var dpr = Math.min(2, window.devicePixelRatio || 1);
	GLOBE.dpr = dpr;
	GLOBE.w = Math.max(1, Math.round(rect.width));
	GLOBE.h = Math.max(1, Math.round(rect.height));
	canvas.width = Math.round(GLOBE.w * dpr);
	canvas.height = Math.round(GLOBE.h * dpr);
	GLOBE.cx = GLOBE.w / 2;
	GLOBE.cy = GLOBE.h / 2;
	GLOBE.radius = Math.min(GLOBE.w, GLOBE.h) * 0.44;
	GLOBE.dirty = true;
}

function drawSphere(ctx) {
	var r = GLOBE.radius * GLOBE.zoom;
	var glow = ctx.createRadialGradient(GLOBE.cx, GLOBE.cy, r * 0.55, GLOBE.cx, GLOBE.cy, r * 1.22);
	glow.addColorStop(0, 'rgba(64,140,235,0.22)');
	glow.addColorStop(1, 'rgba(64,140,235,0)');
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r * 1.22, 0, Math.PI * 2);
	ctx.fill();

	var sea = ctx.createRadialGradient(GLOBE.cx - r * 0.35, GLOBE.cy - r * 0.4, r * 0.1, GLOBE.cx, GLOBE.cy, r);
	sea.addColorStop(0, '#123a63');
	sea.addColorStop(0.55, '#0b2440');
	sea.addColorStop(1, '#061423');
	ctx.fillStyle = sea;
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.fill();
}

function pathRings(ctx, rings) {
	ctx.beginPath();
	// A ring that holds two far-apart pieces (French Guiana beside France, an island
	// across the ocean) would be joined by a straight line drawn over the sea, so a
	// jump this big starts a new piece instead.
	var jump = (GLOBE.radius * GLOBE.zoom * 0.5) ** 2;
	for (var r = 0; r < rings.length; r++) {
		var ring = rings[r];
		var last = null;
		for (var i = 0; i < ring.length; i += 2) {
			var point = project(ring[i], ring[i + 1]);
			if (!last) ctx.moveTo(point[0], point[1]);
			else {
				var dx = point[0] - last[0];
				var dy = point[1] - last[1];
				if (dx * dx + dy * dy > jump) ctx.moveTo(point[0], point[1]);
				else ctx.lineTo(point[0], point[1]);
			}
			last = point;
		}
		ctx.closePath();
	}
}

/** Open polylines, so a border stops where it leaves the coast instead of closing. */
function pathLines(ctx, lines) {
	ctx.beginPath();
	var jump = (GLOBE.radius * GLOBE.zoom * 0.5) ** 2;
	for (var l = 0; l < lines.length; l++) {
		var line = lines[l];
		var last = null;
		for (var i = 0; i < line.length; i += 2) {
			var point = project(line[i], line[i + 1]);
			if (!last) ctx.moveTo(point[0], point[1]);
			else {
				var dx = point[0] - last[0];
				var dy = point[1] - last[1];
				if (dx * dx + dy * dy > jump) ctx.moveTo(point[0], point[1]);
				else ctx.lineTo(point[0], point[1]);
			}
			last = point;
		}
	}
}

function drawCountries(ctx) {
	var shapes = GLOBE.shapes;
	if (!shapes) return;
	var groups = GLOBE.provinceRings;
	for (var id in shapes) {
		var country = STATE.byId[id];
		var fill = GLOBE.fills[id] || colourOf(country);
		pathRings(ctx, shapes[id]);
		ctx.fillStyle = fill;
		ctx.fill('nonzero');
		// Painting the seam in the same colour keeps the hundreds of rings that
		// make up one country from reading as separate pieces.
		ctx.strokeStyle = fill;
		ctx.lineWidth = 1;
		ctx.stroke();
		var list = groups && groups[id];
		if (list && list.length > 1) {
			// Every part is closed all the way round in a thin white line: it runs along
			// the coast and back over the border, so each part reads as one whole shape.
			// Two parts that share a border ask for the same line, so their rims meet
			// instead of leaving a gap, and nothing is drawn across the sea. The wide,
			// faint pass underneath keeps the line soft instead of ruled.
			ctx.lineJoin = 'round';
			ctx.lineCap = 'round';
			var part = 0;
			ctx.strokeStyle = PART_GLOW;
			ctx.lineWidth = 3;
			for (part = 0; part < list.length; part++) {
				pathRings(ctx, list[part]);
				ctx.stroke();
			}
			ctx.strokeStyle = PART_LINE;
			ctx.lineWidth = 1.15;
			for (part = 0; part < list.length; part++) {
				pathRings(ctx, list[part]);
				ctx.stroke();
			}
		}
		pathRings(ctx, shapes[id]);
		ctx.lineWidth = 0.8;
		ctx.strokeStyle = 'rgba(190,220,255,0.32)';
		ctx.stroke();
	}
	drawSelection(ctx);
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
		var ring = rings[r];
		for (var i = 0; i < ring.length; i += 2) {
			var point = project(ring[i], ring[i + 1]);
			if (point[0] < minX) minX = point[0];
			if (point[0] > maxX) maxX = point[0];
			if (point[1] < minY) minY = point[1];
			if (point[1] > maxY) maxY = point[1];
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
		var width = HALO[layer][0] * fit;
		var alpha = HALO[layer][1];
		ctx.shadowColor = 'rgba(214,246,255,' + 0.6 * glow * (alpha + 0.3) + ')';
		ctx.shadowBlur = (6 + width * 3) * glow;
		ctx.lineWidth = width;
		ctx.strokeStyle = 'rgba(238,253,255,' + alpha * glow + ')';
		pathRings(ctx, rings);
		ctx.stroke();
	}
	ctx.restore();
	if (edges && edges.length) {
		var edgeGlow = [0.12, 0.3, 0.8];
		var edgeWidth = [5, 2.4, 1.1];
		ctx.save();
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		ctx.globalCompositeOperation = 'lighter';
		for (var edge = 0; edge < 3; edge++) {
			ctx.shadowColor = 'rgba(224,250,255,' + 0.6 * glow + ')';
			ctx.shadowBlur = (6 + edgeWidth[edge] * 2.6) * glow;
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
	ctx.setTransform(GLOBE.dpr, 0, 0, GLOBE.dpr, 0, 0);
	ctx.clearRect(0, 0, GLOBE.w, GLOBE.h);

	var r = GLOBE.radius * GLOBE.zoom;
	drawSphere(ctx);

	ctx.save();
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.clip();
	drawCountries(ctx);
	ctx.restore();

	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.lineWidth = 1.2;
	ctx.strokeStyle = 'rgba(130,190,255,0.34)';
	ctx.stroke();
}

function loop() {
	render();
	window.requestAnimationFrame(loop);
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

function hitTest(px, py) {
	var shapes = GLOBE.shapes;
	if (!shapes) return null;
	var best = null;
	for (var id in shapes) {
		var rings = shapes[id];
		for (var r = 0; r < rings.length; r++) {
			var ring = rings[r];
			var screen = [];
			var visible = false;
			for (var i = 0; i < ring.length; i += 2) {
				var point = project(ring[i], ring[i + 1]);
				screen.push(point[0], point[1]);
				if (point[2] > 0.1) visible = true;
			}
			if (!visible) continue;
			if (pointInRing(screen, px, py)) {
				best = id;
				break;
			}
		}
		if (best) break;
	}
	return best;
}

/** The part under the finger: which piece of ground, then which of its regions. */
function pickProvince(px, py) {
	var id = hitTest(px, py);
	if (!id) return null;
	var list = GLOBE.provinceRings ? GLOBE.provinceRings[id] : null;
	if (!list) return { country: id, index: 0 };
	for (var p = 0; p < list.length; p++) {
		var rings = list[p];
		for (var r = 0; r < rings.length; r++) {
			var ring = rings[r];
			var screen = [];
			var visible = false;
			for (var i = 0; i < ring.length; i += 2) {
				var point = project(ring[i], ring[i + 1]);
				screen.push(point[0], point[1]);
				if (point[2] > 0.1) visible = true;
			}
			if (visible && pointInRing(screen, px, py)) return { country: id, index: p };
		}
	}
	return { country: id, index: 0 };
}

function selectProvince(countryId, index) {
	if (!countryId) {
		GLOBE.selected = null;
		GLOBE.glowTarget = 0;
	} else {
		GLOBE.selected = { country: countryId, index: index };
		GLOBE.glowTarget = 1;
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
		canvas.setPointerCapture(event.pointerId);
		pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
		if (activeCount() === 1) {
			dragging = true;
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
		GLOBE.yaw -= dx * 0.3;
		GLOBE.pitch = Math.max(-70, Math.min(70, GLOBE.pitch + dy * 0.22));
		GLOBE.dirty = true;
	});

	function release(event) {
		delete pointers[event.pointerId];
		if (activeCount() < 2) pinchStart = 0;
		if (activeCount() === 0) {
			canvas.classList.remove('is-dragging');
			if (dragging && moved < 10) {
				var rect = canvas.getBoundingClientRect();
				var at = pickProvince(event.clientX - rect.left, event.clientY - rect.top);
				selectProvince(at ? at.country : null, at ? at.index : 0);
			}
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

function bindGlobeButtons() {
	el('zoom-in').addEventListener('click', function () {
		GLOBE.zoom = Math.min(ZOOM_MAX, GLOBE.zoom * 1.25);
		GLOBE.dirty = true;
	});
	el('zoom-out').addEventListener('click', function () {
		GLOBE.zoom = Math.max(ZOOM_MIN, GLOBE.zoom / 1.25);
		GLOBE.dirty = true;
	});
	el('reset-view').addEventListener('click', function () {
		GLOBE.zoom = 1;
		GLOBE.yaw = 52;
		GLOBE.pitch = 20;
		selectProvince(null, 0);
		GLOBE.dirty = true;
	});
}

function enterGlobe() {
	if (!GLOBE.canvas) {
		GLOBE.canvas = el('globe');
		GLOBE.ctx = GLOBE.canvas.getContext('2d');
	}
	fitCanvas();
	bindGlobeInput();
	bindGlobeButtons();
	window.requestAnimationFrame(loop);

	if (!STATE.geometry) {
		api('/api/globe?v=13').then(function (data) {
			STATE.geometry = data;
			GLOBE.shapes = data.countries || {};
			GLOBE.provinces = data.provinces || {};
			GLOBE.provinceRings = {};
			GLOBE.provinceLines = {};
			GLOBE.provinceSeams = {};
			for (var id in GLOBE.provinces) {
				GLOBE.provinceRings[id] = GLOBE.provinces[id].map(function (province) {
					return province.rings.map(decodeRing);
				});
				GLOBE.provinceLines[id] = GLOBE.provinces[id].map(function (province) {
					return (province.lines || []).map(decodeRing);
				});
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
});

window.addEventListener('orientationchange', function () {
	setTimeout(fitCanvas, 200);
});
`;
