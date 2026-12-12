/**
 * The globe: an orthographic relief of the whole world on a canvas, filled by
 * whoever holds each country. There is one page in this game and this is it —
 * drag to spin, pinch or wheel to zoom, tap a country to read its sheet.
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
	fills: {},
	hovered: null,
	selected: null,
	dirty: true,
	pending: false
};

var DEG = Math.PI / 180;
var HORIZON = 0.02;
var ZOOM_MIN = 1;
var ZOOM_MAX = 5;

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

function strokeOf(country) {
	if (!country || !country.ownerId) return 'rgba(150,185,225,0.22)';
	return 'hsl(' + hueOf(country.ownerId) + ' 70% 68%)';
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

function drawCountries(ctx, detail) {
	var shapes = GLOBE.shapes;
	if (!shapes) return;
	for (var id in shapes) {
		var country = STATE.byId[id];
		var rings = shapes[id];
		ctx.beginPath();
		for (var r = 0; r < rings.length; r++) {
			var ring = rings[r];
			for (var i = 0; i < ring.length; i += 2) {
				var point = project(ring[i], ring[i + 1]);
				if (i === 0) ctx.moveTo(point[0], point[1]);
				else ctx.lineTo(point[0], point[1]);
			}
			ctx.closePath();
		}
		ctx.fillStyle = GLOBE.fills[id] || colourOf(country);
		if (id === GLOBE.hovered) ctx.fillStyle = 'rgba(150,210,255,0.42)';
		ctx.fill('evenodd');
		ctx.lineWidth = 0.7;
		ctx.strokeStyle = strokeOf(country);
		ctx.stroke();
	}
	if (detail) drawProvinces(ctx);
}

function drawProvinces(ctx) {
	var provinces = GLOBE.provinceRings;
	if (!provinces) return;
	for (var id in provinces) {
		if (!STATE.byId[id]) continue;
		var list = provinces[id];
		if (!list) continue;
		for (var p = 0; p < list.length; p++) {
			var rings = list[p];
			ctx.beginPath();
			for (var r = 0; r < rings.length; r++) {
				var ring = rings[r];
				for (var i = 0; i < ring.length; i += 2) {
					var point = project(ring[i], ring[i + 1]);
					if (i === 0) ctx.moveTo(point[0], point[1]);
					else ctx.lineTo(point[0], point[1]);
				}
				ctx.closePath();
			}
			ctx.fillStyle = p % 2 ? 'rgba(190,225,255,0.05)' : 'rgba(190,225,255,0.12)';
			ctx.fill('evenodd');
		}
	}
}

function render() {
	var canvas = GLOBE.canvas;
	var ctx = GLOBE.ctx;
	if (!canvas || !ctx || !GLOBE.dirty) return;
	GLOBE.dirty = false;
	ctx.setTransform(GLOBE.dpr, 0, 0, GLOBE.dpr, 0, 0);
	ctx.clearRect(0, 0, GLOBE.w, GLOBE.h);

	var r = GLOBE.radius * GLOBE.zoom;
	drawSphere(ctx);

	ctx.save();
	ctx.beginPath();
	ctx.arc(GLOBE.cx, GLOBE.cy, r, 0, Math.PI * 2);
	ctx.clip();
	drawCountries(ctx, GLOBE.zoom >= 1.7);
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
		if (!STATE.byId[id]) continue;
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

function centroidOf(id) {
	var rings = GLOBE.shapes ? GLOBE.shapes[id] : null;
	if (!rings || !rings.length) return null;
	var ring = rings[0];
	var lon = 0;
	var lat = 0;
	var count = 0;
	for (var i = 0; i < ring.length; i += 2) {
		lon += ring[i];
		lat += ring[i + 1];
		count++;
	}
	if (!count) return null;
	return [lon / count, lat / count];
}

function formatNumber(value) {
	if (typeof value !== 'number' || !isFinite(value)) return '—';
	return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function statHtml(label, value) {
	return '<div class="stat"><span class="stat__k">' + label + '</span><span class="stat__v">' + value + '</span></div>';
}

function openSheet(id) {
	var country = STATE.byId[id];
	if (!country) return;
	GLOBE.selected = id;
	el('sheet').hidden = false;
	el('sheet-flag').textContent = country.flag || '';
	el('sheet-title').textContent = country.nameFa || country.name;
	el('sheet-sub').textContent = country.name;

	var stats = '';
	if (country.ownerName) stats += statHtml('فرمانده', country.ownerName);
	else stats += statHtml('فرمانده', 'آزاد');
	if (country.profile) {
		stats += statHtml('جمعیت', formatNumber(country.profile.population));
		stats += statHtml('مساحت (km²)', formatNumber(country.profile.areaKm2));
		if (country.profile.region) stats += statHtml('منطقه', country.profile.region);
	}
	el('sheet-stats').innerHTML = stats;

	var list = GLOBE.provinces ? GLOBE.provinces[id] : null;
	var box = el('sheet-provinces');
	if (list && list.length) {
		var html = '<p class="sheet__label">استان‌ها <b>' + list.length + '</b></p>';
		for (var i = 0; i < list.length; i++) html += '<span class="province">' + list[i].name + '</span>';
		box.innerHTML = html;
	} else {
		box.innerHTML = '';
	}

	var claim = el('sheet-claim');
	var canClaim = STATE.me && !country.ownerId;
	claim.hidden = !canClaim;
	setAlert(el('sheet-error'), '');
}

function closeSheet() {
	GLOBE.selected = null;
	el('sheet').hidden = true;
}

function claimSelected() {
	if (!GLOBE.selected) return;
	var button = el('sheet-claim');
	button.disabled = true;
	api('/api/world/claim', { method: 'POST', body: { countryId: GLOBE.selected } }).then(function (data) {
		STATE.world = data;
		STATE.me = data.me;
		STATE.countries = data.countries || [];
		STATE.byId = {};
		for (var i = 0; i < STATE.countries.length; i++) STATE.byId[STATE.countries[i].id] = STATE.countries[i];
		renderMe();
		renderStats();
		refreshGlobeColours();
		openSheet(GLOBE.selected);
		toast('این کشور حالا مال توست');
	}).catch(function (error) {
		setAlert(el('sheet-error'), message(error));
	}).then(function () { button.disabled = false; });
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
		GLOBE.yaw -= dx * (0.35 / Math.max(1, GLOBE.zoom * 0.7));
		GLOBE.pitch = Math.max(-80, Math.min(80, GLOBE.pitch + dy * (0.3 / Math.max(1, GLOBE.zoom * 0.7))));
		GLOBE.dirty = true;
	});

	function release(event) {
		delete pointers[event.pointerId];
		if (activeCount() < 2) pinchStart = 0;
		if (activeCount() === 0) {
			canvas.classList.remove('is-dragging');
			if (dragging && moved < 8) {
				var rect = canvas.getBoundingClientRect();
				var id = hitTest(event.clientX - rect.left, event.clientY - rect.top);
				if (id) {
					var at = centroidOf(id);
					if (at) {
						GLOBE.yaw = at[0];
						GLOBE.pitch = Math.max(-70, Math.min(70, at[1]));
						GLOBE.dirty = true;
					}
					openSheet(id);
				} else {
					closeSheet();
				}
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
		GLOBE.yaw = 52;
		GLOBE.pitch = 20;
		GLOBE.zoom = 1;
		GLOBE.dirty = true;
		closeSheet();
	});
	el('sheet-close').addEventListener('click', closeSheet);
	el('sheet-claim').addEventListener('click', claimSelected);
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
		api('/api/globe?v=3').then(function (data) {
			STATE.geometry = data;
			GLOBE.shapes = data.countries || {};
			GLOBE.provinces = data.provinces || {};
			GLOBE.provinceRings = {};
			for (var id in GLOBE.provinces) {
				GLOBE.provinceRings[id] = GLOBE.provinces[id].map(function (province) {
					return province.rings.map(decodeRing);
				});
			}
			refreshGlobeColours();
			if (typeof renderStats === 'function') renderStats();
			GLOBE.dirty = true;
		}).catch(function (error) { toast(message(error)); });
	} else {
		refreshGlobeColours();
	}

	var hint = el('hint');
	setTimeout(function () { if (hint) hint.classList.add('is-off'); }, 6000);
}

window.addEventListener('resize', function () {
	fitCanvas();
});

window.addEventListener('orientationchange', function () {
	setTimeout(fitCanvas, 200);
});
`;
