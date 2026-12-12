/**
 * The 3D globe on the map tab: an orthographic sphere drawn on a canvas, with
 * the real outlines of the 40 countries in play. Drag to spin it, tap a country
 * to open its attack sheet, own country glows in the signal orange, rivals get
 * a colour each and unclaimed countries stay grey.
 */
export const APP_JS_GLOBE = String.raw`
	var GLOBE_RIVAL_COLORS = ['#4db2ff', '#a487ff', '#34d399', '#ff7aa8', '#ffd166', '#5eead4', '#f472b6', '#93c5fd'];
	var GLOBE_FREE = '#3f4650';
	var GLOBE_FREE_EDGE = '#525b67';
	var GLOBE_MINE = '#ff8a3d';

	var globe = {
		canvas: null,
		ctx: null,
		rings: null,
		centroids: null,
		loading: false,
		failed: false,
		yaw: -0.55,
		pitch: 0.28,
		spin: 0.00006,
		width: 0,
		height: 0,
		dpr: 1,
		raf: 0,
		last: 0,
		drag: null,
		hover: null,
		palette: null,
		box: null,
		zoom: 1,
		zoomMax: 20,
		panX: 0,
		panY: 0,
		pointers: {},
		pinch: null,
		gesture: false,
		lastTapAt: 0,
		sitesCache: null
	};

	function globeView() {
		var radius = Math.min(globe.width, globe.height) * 0.45 * globe.zoom;
		return { radius: radius, cx: globe.width / 2 + globe.panX, cy: globe.height / 2 + globe.panY };
	}

	function globeClampView() {
		if (!isFinite(globe.zoom)) globe.zoom = 1;
		globe.zoom = Math.max(1, Math.min(globe.zoomMax, globe.zoom));
		if (!isFinite(globe.panX)) globe.panX = 0;
		if (!isFinite(globe.panY)) globe.panY = 0;
		var view = globeView();
		// Panning was allowed to push the sphere mostly off the canvas, which on a
		// narrow phone leaves a screen of empty background: the map looks dead
		// because there is nothing left to see in it. The globe now keeps covering
		// the canvas, with only a small nudge of slack.
		var slackX = Math.max(0, view.radius - globe.width * 0.5) + globe.width * 0.06;
		var slackY = Math.max(0, view.radius - globe.height * 0.5) + globe.height * 0.06;
		globe.panX = Math.max(-slackX, Math.min(slackX, globe.panX));
		globe.panY = Math.max(-slackY, Math.min(slackY, globe.panY));
	}

	function globeZoomAt(nextZoom, px, py) {
		var before = globeView();
		if (!(before.radius > 0)) return;
		var nx = (px - before.cx) / before.radius;
		var ny = (py - before.cy) / before.radius;
		globe.zoom = Math.max(1, Math.min(globe.zoomMax, nextZoom));
		var after = globeView();
		globe.panX += px - (after.cx + nx * after.radius);
		globe.panY += py - (after.cy + ny * after.radius);
		if (globe.zoom <= 1.001) {
			globe.panX = 0;
			globe.panY = 0;
		}
		globeClampView();
	}

	var GLOBE_DATA = null;

	function globeRivalColor(ownerId) {
		if (!globe.palette) {
			var ids = [];
			var list = state.countries || [];
			for (var i = 0; i < list.length; i++) {
				var owner = list[i].ownerId;
				if (!owner || (state.me && owner === state.me.id)) continue;
				if (ids.indexOf(owner) < 0) ids.push(owner);
			}
			ids.sort();
			globe.palette = {};
			for (var k = 0; k < ids.length; k++) globe.palette[ids[k]] = GLOBE_RIVAL_COLORS[k % GLOBE_RIVAL_COLORS.length];
		}
		return globe.palette[ownerId] || GLOBE_RIVAL_COLORS[0];
	}

	function globeCountryById(id) {
		var list = state.countries || [];
		if (globe.countryIndexList !== list) {
			globe.countryIndexList = list;
			globe.countryIndex = {};
			for (var i = 0; i < list.length; i++) globe.countryIndex[list[i].id] = list[i];
			// A room hands out its own copies of the map (19633.russia) while the
			// outlines and provinces are keyed by the base country, so index both.
			for (var k = 0; k < list.length; k++) {
				var cut = String(list[k].id).indexOf('.');
				if (cut < 0) continue;
				var base = String(list[k].id).slice(cut + 1);
				if (!globe.countryIndex[base]) globe.countryIndex[base] = list[k];
			}
		}
		return (globe.countryIndex && globe.countryIndex[id]) || null;
	}

	/** Copies a ring lookup's base entry to the room's own id (19633.russia). */
	function globeAliasKeys(map, flag) {
		var list = state.countries || [];
		if (!map || globe[flag] === list) return map;
		globe[flag] = list;
		for (var i = 0; i < list.length; i++) {
			var id = String(list[i].id);
			var cut = id.indexOf('.');
			if (cut < 0 || map[id]) continue;
			var base = id.slice(cut + 1);
			if (map[base]) map[id] = map[base];
		}
		return map;
	}

	function globeColorOf(country) {
		if (!country || !country.ownerId) return GLOBE_FREE;
		if (state.me && country.ownerId === state.me.id) return GLOBE_MINE;
		return globeRivalColor(country.ownerId);
	}

	function globeEdgeOf(country) {
		if (!country || !country.ownerId) return GLOBE_FREE_EDGE;
		return 'rgba(255,255,255,0.42)';
	}

	var GLOBE_CACHE_KEY = 'ww.globe.v1';
	var GLOBE_CACHE_TTL = 24 * 60 * 60 * 1000;

	/** The outlines never change between deploys, so a revisit paints from disk first. */
	function globeCacheRead() {
		try {
			var raw = window.localStorage.getItem(GLOBE_CACHE_KEY);
			if (!raw) return null;
			var saved = JSON.parse(raw);
			if (!saved || !saved.countries || !saved.at || Date.now() - saved.at > GLOBE_CACHE_TTL) return null;
			return saved;
		} catch (error) {
			return null;
		}
	}

	function globeCacheWrite(countries, provinces) {
		try {
			window.localStorage.setItem(GLOBE_CACHE_KEY, JSON.stringify({ at: Date.now(), countries: countries, provinces: provinces }));
		} catch (error) {
			// A full quota just means the next visit loads them again.
		}
	}

	function globeAdopt(countries, provinces) {
		GLOBE_DATA = countries || {};
		layer.provinceSource = provinces || {};
	}

	function globeLoad() {
		if (GLOBE_DATA || globe.loading) return Promise.resolve();
		globe.loading = true;
		var saved = globeCacheRead();
		if (saved) globeAdopt(saved.countries, saved.provinces);
		return api('/globe')
			.then(function (data) {
				globeAdopt(data && data.countries, data && data.provinces);
				globeCacheWrite(GLOBE_DATA, layer.provinceSource);
				globe.loading = false;
			})
			.catch(function () {
				globe.loading = false;
				if (!GLOBE_DATA) globe.failed = true;
			});
	}

	function globeRings() {
		if (globe.rings || !GLOBE_DATA) return globe.rings;
		var cache = {};
		Object.keys(GLOBE_DATA).forEach(function (id) {
			var polys = GLOBE_DATA[id] || [];
			var out = [];
			for (var p = 0; p < polys.length; p++) {
				var flat = polys[p];
				var ring = new Float64Array(flat.length);
				for (var i = 0; i < flat.length; i += 2) {
					ring[i] = (flat[i] * Math.PI) / 180;
					ring[i + 1] = (flat[i + 1] * Math.PI) / 180;
				}
				out.push(ring);
			}
			cache[id] = out;
		});
		globe.rings = cache;
		return cache;
	}

	/** A room hands out its own copies of the map, so 19633.russia is russia. */
	function globeBaseId(id) {
		var text = String(id || '');
		var cut = text.indexOf('.');
		return cut < 0 ? text : text.slice(cut + 1);
	}

	/** Rings of a country id, whatever room prefixes it (19633.russia). */
	function globeRingOf(id) {
		var rings = globeRings();
		if (!rings) return null;
		if (rings[id]) return rings[id];
		return rings[globeBaseId(id)] || null;
	}

	function globeCentroidOf(id) {
		var centers = globeCentroids();
		if (!centers) return null;
		if (centers[id]) return centers[id];
		return centers[globeBaseId(id)] || null;
	}

	function globeResize() {
		var canvas = globe.canvas;
		if (!canvas) return;
		var rect = canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		var dpr = Math.min(2, window.devicePixelRatio || 1);
		globe.box = rect;
		globe.width = rect.width;
		globe.height = rect.height;
		globe.dpr = dpr;
		canvas.width = Math.round(rect.width * dpr);
		canvas.height = Math.round(rect.height * dpr);
		if (globe.ctx) globe.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}

	function globeProject(lon, lat, radius, cx, cy) {
		var cosLat = Math.cos(lat);
		var x = cosLat * Math.sin(lon);
		var y = Math.sin(lat);
		var z = cosLat * Math.cos(lon);
		var cy1 = Math.cos(globe.yaw);
		var sy1 = Math.sin(globe.yaw);
		var x1 = x * cy1 + z * sy1;
		var z1 = -x * sy1 + z * cy1;
		var cp = Math.cos(globe.pitch);
		var sp = Math.sin(globe.pitch);
		var y2 = y * cp - z1 * sp;
		var z2 = y * sp + z1 * cp;
		var scale = 1;
		if (z2 < 0) {
			var len = Math.sqrt(x1 * x1 + y2 * y2) || 1;
			scale = 1 / len;
		}
		return [cx + x1 * radius * scale, cy - y2 * radius * scale, z2];
	}

	function globeUnproject(px, py, radius, cx, cy) {
		var nx = (px - cx) / radius;
		var ny = (cy - py) / radius;
		var r2 = nx * nx + ny * ny;
		if (r2 > 1) return null;
		var z2 = Math.sqrt(1 - r2);
		var cp = Math.cos(globe.pitch);
		var sp = Math.sin(globe.pitch);
		var y = ny * cp + z2 * sp;
		var z1 = -ny * sp + z2 * cp;
		var cy1 = Math.cos(globe.yaw);
		var sy1 = Math.sin(globe.yaw);
		var x = nx * cy1 - z1 * sy1;
		var z = nx * sy1 + z1 * cy1;
		return [Math.atan2(x, z), Math.asin(Math.max(-1, Math.min(1, y)))];
	}

	function globeAnchor(polys) {
		var ring = polys[0];
		if (!ring || !ring.length) return null;
		var n = ring.length / 2;
		var sx = 0;
		var sy = 0;
		var sz = 0;
		var minLon = Infinity;
		var maxLon = -Infinity;
		var minLat = Infinity;
		var maxLat = -Infinity;
		for (var i = 0; i < n; i++) {
			var lon = ring[i * 2];
			var lat = ring[i * 2 + 1];
			sx += Math.cos(lat) * Math.sin(lon);
			sy += Math.sin(lat);
			sz += Math.cos(lat) * Math.cos(lon);
			if (lon < minLon) minLon = lon;
			if (lon > maxLon) maxLon = lon;
			if (lat < minLat) minLat = lat;
			if (lat > maxLat) maxLat = lat;
		}
		var mean = [Math.atan2(sx, sz), Math.atan2(sy, Math.sqrt(sx * sx + sz * sz))];
		var best = null;
		var bestScore = Infinity;
		function consider(px, py) {
			if (!globeInsideRings(polys, px, py)) return;
			var gap = (px - mean[0]) * (px - mean[0]) + (py - mean[1]) * (py - mean[1]);
			// Prefer a point the globe can actually centre on, so the country faces the player.
			var score = gap + Math.max(0, Math.abs(py) - 0.9) * 12;
			if (score < bestScore) {
				bestScore = score;
				best = [px, py];
			}
		}
		consider(mean[0], mean[1]);
		if (!best || Math.abs(mean[1]) > 0.9) {
			for (var gx = 0; gx <= 12; gx++) {
				for (var gy = 0; gy <= 12; gy++) {
					consider(minLon + ((maxLon - minLon) * gx) / 12, minLat + ((maxLat - minLat) * gy) / 12);
				}
			}
		}
		return best || mean;
	}

	function globeCentroids() {
		if (globe.centroids) return globe.centroids;
		var rings = globeRings();
		if (!rings) return null;
		var out = {};
		Object.keys(rings).forEach(function (id) {
			var anchor = globeAnchor(rings[id]);
			if (anchor) out[id] = anchor;
		});
		globe.centroids = out;
		return out;
	}


	function globeDistance(lat1, lon1, lat2, lon2) {
		var dLat = lat2 - lat1;
		var dLon = Math.abs(lon2 - lon1);
		if (dLon > Math.PI) dLon = Math.PI * 2 - dLon;
		var mid = Math.cos((lat1 + lat2) / 2);
		return Math.sqrt(dLat * dLat + dLon * mid * dLon * mid);
	}

	/**
	 * A marker must sit on the country it names: a site seeded outside the border
	 * slides to the closest point inside the outline, and a port slides to the
	 * shore, just inside the coastal ring, so it hugs the water like a harbour.
	 * Everything here works in radians, the unit of the outlines and the projection.
	 */
	function globeNearestBorder(polys, lon, lat) {
		var best = null;
		var bestGap = Infinity;
		for (var p = 0; p < polys.length; p++) {
			var ring = polys[p];
			var n = ring.length / 2;
			for (var i = 0; i < n; i++) {
				var li = ring[i * 2] + Math.round((lon - ring[i * 2]) / (Math.PI * 2)) * Math.PI * 2;
				var bi = ring[i * 2 + 1];
				var dLon = li - lon;
				var dLat = bi - lat;
				var gap = dLon * dLon + dLat * dLat;
				if (gap < bestGap) {
					bestGap = gap;
					best = [li, bi];
				}
			}
		}
		return best;
	}

	function globeInwardPoint(polys, anchor, border, step) {
		var dLon = anchor[0] - border[0];
		dLon -= Math.round(dLon / (Math.PI * 2)) * Math.PI * 2;
		var dLat = anchor[1] - border[1];
		for (var k = 0; k < 8; k++) {
			var lon = border[0] + dLon * step;
			var lat = Math.max(-1.45, Math.min(1.45, border[1] + dLat * step));
			var wrapped = lon - Math.round(lon / (Math.PI * 2)) * Math.PI * 2;
			if (globeInsideRings(polys, wrapped, lat)) return [wrapped, lat];
			step *= 2;
		}
		return null;
	}

	function globeCountryAt(lon, lat) {
		var rings = globeRings();
		if (!rings) return null;
		var ids = Object.keys(rings);
		for (var k = 0; k < ids.length; k++) {
			if (globeInsideRings(rings[ids[k]], lon, lat)) return ids[k];
		}
		return null;
	}

	function globeRelocateMarker(polys, lon, lat, port) {
		var inside = globeInsideRings(polys, lon, lat);
		var anchor = globeAnchor(polys) || [lon, lat];
		var border = globeNearestBorder(polys, lon, lat);
		if (!border) return [lon, lat];
		if (!port) return inside ? [lon, lat] : globeInwardPoint(polys, anchor, border, 0.01) || anchor;
		var outLon = border[0] + (border[0] - anchor[0]) * 0.02;
		var outLat = Math.max(-1.45, Math.min(1.45, border[1] + (border[1] - anchor[1]) * 0.02));
		var shore = !globeCountryAt(outLon, outLat);
		if (shore) return globeInwardPoint(polys, anchor, border, 0.004) || border;
		return inside ? [lon, lat] : globeInwardPoint(polys, anchor, border, 0.01) || anchor;
	}

	function globeInsideRings(polys, lon, lat) {
		for (var p = 0; p < polys.length; p++) {
			var ring = polys[p];
			var n = ring.length / 2;
			var inside = false;
			for (var i = 0, j = n - 1; i < n; j = i++) {
				var li = ring[i * 2];
				var bi = ring[i * 2 + 1];
				var lj = ring[j * 2];
				var bj = ring[j * 2 + 1];
				var shiftI = li + Math.round((lon - li) / (Math.PI * 2)) * Math.PI * 2;
				var shiftJ = lj + Math.round((lon - lj) / (Math.PI * 2)) * Math.PI * 2;
				if (bi > lat !== bj > lat && lon < ((shiftJ - shiftI) * (lat - bi)) / (bj - bi) + shiftI) inside = !inside;
			}
			if (inside) return true;
		}
		return false;
	}

	function globeHitTest(px, py) {
		var rings = globeRings();
		var centers = globeCentroids();
		if (!rings || !centers) return null;
		var view = globeView();
		var target = globeUnproject(px, py, view.radius, view.cx, view.cy);
		if (!target) return null;
		var lon = target[0];
		var lat = target[1];
		var found = null;
		var best = 0.95;
		Object.keys(rings).forEach(function (id) {
			var center = centers[id];
			if (!center) return;
			var distance = globeDistance(lat, lon, center[1], center[0]);
			if (distance >= best) return;
			if (globeInsideRings(rings[id], lon, lat)) {
				best = distance;
				found = id;
			}
		});
		return found;
	}

	function globeLabel(country) {
		if (!country) return '';
		if (!country.ownerId) return (country.nameFa || country.name) + ' · آزاد';
		if (state.me && country.ownerId === state.me.id) return (country.nameFa || country.name) + ' · مال تو';
		return (country.nameFa || country.name) + ' · ' + (country.ownerName || 'ناشناس');
	}

	function globeDrawSphere(ctx, cx, cy, radius) {
		var base = ctx.createRadialGradient(cx - radius * 0.4, cy - radius * 0.45, radius * 0.12, cx, cy, radius * 1.02);
		base.addColorStop(0, '#16324b');
		base.addColorStop(0.55, '#0c1d2e');
		base.addColorStop(1, '#070d16');
		ctx.fillStyle = base;
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.fill();
	}

	function globeDrawGraticule(ctx, cx, cy, radius) {
		ctx.strokeStyle = 'rgba(140, 180, 220, 0.09)';
		ctx.lineWidth = 1;
		var lat, lon, t, point, first;
		for (lat = -60; lat <= 60; lat += 30) {
			ctx.beginPath();
			first = true;
			for (lon = -180; lon <= 180; lon += 4) {
				point = globeProject((lon * Math.PI) / 180, (lat * Math.PI) / 180, radius, cx, cy);
				if (point[2] <= 0) {
					first = true;
					continue;
				}
				if (first) {
					ctx.moveTo(point[0], point[1]);
					first = false;
				} else ctx.lineTo(point[0], point[1]);
			}
			ctx.stroke();
		}
		for (lon = -180; lon < 180; lon += 30) {
			ctx.beginPath();
			first = true;
			for (t = -88; t <= 88; t += 4) {
				point = globeProject((lon * Math.PI) / 180, (t * Math.PI) / 180, radius, cx, cy);
				if (point[2] <= 0) {
					first = true;
					continue;
				}
				if (first) {
					ctx.moveTo(point[0], point[1]);
					first = false;
				} else ctx.lineTo(point[0], point[1]);
			}
			ctx.stroke();
		}
	}

	function globeDrawCountries(ctx, cx, cy, radius) {
		var rings = globeRings();
		if (!rings) return;
		ctx.lineJoin = 'round';
		Object.keys(rings).forEach(function (id) {
			var country = globeCountryById(id);
			var polys = rings[id];
			var fill = globeColorOf(country);
			var hovered = id === globe.hover;
			var edge = hovered ? 'rgba(255,255,255,0.9)' : globeEdgeOf(country);
			for (var p = 0; p < polys.length; p++) {
				var ring = polys[p];
				var n = ring.length / 2;
				// Zoomed out, a country is a few dozen pixels across: every other
				// point draws the same outline for half the work.
				var stride = radius < 260 && n > 30 ? 2 : 1;
				var visible = false;
				ctx.beginPath();
				for (var i = 0; i < n; i += stride) {
					var point = globeProject(ring[i * 2], ring[i * 2 + 1], radius, cx, cy);
					if (point[2] > 0) visible = true;
					if (i === 0) ctx.moveTo(point[0], point[1]);
					else ctx.lineTo(point[0], point[1]);
				}
				if (!visible) continue;
				ctx.closePath();
				ctx.fillStyle = fill;
				ctx.fill();
				ctx.strokeStyle = edge;
				ctx.lineWidth = hovered ? 1.6 : 0.7;
				ctx.stroke();
				if (country && state.me && country.ownerId === state.me.id) {
					ctx.save();
					ctx.shadowColor = 'rgba(255, 138, 61, 0.9)';
					ctx.shadowBlur = 9;
					ctx.strokeStyle = '#ffd0aa';
					ctx.lineWidth = 1.2;
					ctx.stroke();
					ctx.restore();
				}
			}
		});
	}

	function globeDrawShade(ctx, cx, cy, radius) {
		// The rim used to be a fixed 62% black. Zoomed in, the sphere is several
		// times the canvas, so that rim band lands on the whole screen and the map
		// turns black; the shade therefore thins out with zoom, where the rim is
		// off screen anyway.
		var dim = 1 / (1 + Math.max(0, globe.zoom - 1) * 0.55);
		var shade = ctx.createRadialGradient(cx - radius * 0.38, cy - radius * 0.42, radius * 0.05, cx, cy, radius);
		shade.addColorStop(0, 'rgba(186, 220, 255, ' + (0.16 * Math.min(1, dim * 1.8)).toFixed(3) + ')');
		shade.addColorStop(0.45, 'rgba(8, 16, 26, 0)');
		shade.addColorStop(1, 'rgba(0, 0, 0, ' + (0.62 * dim).toFixed(3) + ')');
		ctx.fillStyle = shade;
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.fill();

		ctx.strokeStyle = 'rgba(120, 190, 255, 0.35)';
		ctx.lineWidth = 1.4;
		ctx.beginPath();
		ctx.arc(cx, cy, radius + 0.7, 0, Math.PI * 2);
		ctx.stroke();

		var glow = ctx.createRadialGradient(cx, cy, radius * 0.97, cx, cy, radius * 1.16);
		glow.addColorStop(0, 'rgba(90, 170, 255, 0.30)');
		glow.addColorStop(1, 'rgba(90, 170, 255, 0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(cx, cy, radius * 1.16, 0, Math.PI * 2);
		ctx.fill();
	}

	function globeDrawLabel(ctx, cx, cy, radius) {
		var country = globeCountryById(globe.hover);
		var text = globeLabel(country);
		if (!text) return;
		ctx.font = '600 13px IRANSansX, system-ui, sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		var pad = 10;
		var width = ctx.measureText(text).width + pad * 2;
		var top = Math.max(4, cy - radius - 26);
		ctx.fillStyle = 'rgba(8, 14, 22, 0.88)';
		ctx.beginPath();
		if (ctx.roundRect) ctx.roundRect(cx - width / 2, top, width, 24, 12);
		else ctx.rect(cx - width / 2, top, width, 24);
		ctx.fill();
		ctx.fillStyle = '#e8f0f8';
		ctx.fillText(text, cx, top + 12);
	}

	/* ---------- traffic layer: provinces, convoys, routes ---------- */

	var GLOBE_MODE_COLOR = { sea: '#38bdf8', land: '#fbbf24', air: '#c084fc' };
	var GLOBE_MODE_NAME = { sea: 'کشتی', land: 'زمینی', air: 'هوایی' };
	var GLOBE_PROVINCE = '#a9bccd';
	var GLOBE_PROVINCE_MINE = '#ffd0aa';
	var GLOBE_OCCUPIED = '#ef4444';
	var GLOBE_LAYER_REFRESH_MS = 20000;
	/** Missiles fly in seconds: their list is small and polled this often. */
	var GLOBE_MISSILE_REFRESH_MS = 4000;
	/** How long the fireball of a landing stays on the map, then the salvo is gone. */
	var GLOBE_BLAST_SECONDS = 3.2;

	var layer = {
		data: null,
		loadedAt: 0,
		loading: false,
		spots: null,
		provinceSource: null,
		shapes: null,
		shapesTick: 0,
		filters: { provinces: true, routes: true, sea: true, land: true, air: true, missiles: true }
	};

	function globeLayerLoad(force) {
		if (layer.loading) return;
		if (!force && layer.data && Date.now() - layer.loadedAt < GLOBE_LAYER_REFRESH_MS) return;
		layer.loading = true;
		api('/logistics')
			.then(function (data) {
				layer.data = data || null;
				layer.loadedAt = Date.now();
				layer.spots = null;
				// Missiles travel on their own clock: they come from the war desk,
				// not from the freight list, and only arrive if the player may see them.
				return api('/attacks?limit=20')
					.then(function (war) {
						if (war && war.now) state.clockOffset = war.now - Date.now() / 1000;
						if (layer.data) layer.data.missiles = war.missiles || [];
					})
					.catch(function () {});
			})
			.catch(function () {
				// Keep the last snapshot on the globe and try again next cycle.
				layer.loadedAt = Date.now();
			})
			.then(function () {
				layer.loading = false;
				globeLayerChrome();
			});
	}

	/** Only the missiles in flight, refreshed far more often than the freight map. */
	function globeMissileLoad() {
		var layer = state.globeLayer;
		if (!layer || !layer.data) return;
		layer.missilesLoading = true;
		api('/attacks?limit=20')
			.then(function (war) {
				// The salvo times are the server's: adopt its clock before drawing.
				if (war && war.now) state.clockOffset = war.now - Date.now() / 1000;
				layer.data.missiles = (war && war.missiles) || [];
			})
			.catch(function () {})
			.then(function () {
				layer.missilesAt = Date.now();
				layer.missilesLoading = false;
			});
	}

	function globeLayerChrome() {	var sat = document.getElementById('globe-sat');
		var data = layer.data;
		if (!sat) return;
		if (!data) {
			sat.innerHTML = '<span class="globe__satnote">لایهٔ ترافیک در حال بارگذاری…</span>';
			return;
		}
		var sats = data.satellites || (data.satellite ? [data.satellite] : []);
		var logistics = sats[0] || null;
		var recon = sats[1] || null;
		var parts = [];
		if (logistics && logistics.owned) {
			parts.push(
				'<span class="globe__satnote is-live">ماهواره جاسوسی در مدار · ' +
					fmt.format((data.shipments || []).length) +
					' محمولهٔ در راه</span>',
			);
		} else if (logistics) {
			parts.push(
				'<span class="globe__satnote">بدون ماهواره فقط محموله‌های خودت را می‌بینی.</span>' +
					'<button type="button" class="globe__buy" data-globe-buy="logistics">ماهواره جاسوسی · ' +
					money(logistics.price) +
					'</button>',
			);
		}
		var missiles = (data.missiles || []).length;
		if (recon && recon.owned) {
			parts.push(
				'<span class="globe__satnote is-live">KH-11 KENNEN · ' + fmt.format(missiles) + ' موشک در پرواز</span>',
			);
		} else if (recon) {
			parts.push(
				'<span class="globe__satnote">موشک‌های دیگران را نمی‌بینی.</span>' +
					'<button type="button" class="globe__buy" data-globe-buy="recon">ماهواره شناسایی KH-11 · ' +
					money(recon.price) +
					'</button>',
			);
		}
		if (data.radarSatellite) {
			if (data.radarSatellite.owned) {
				parts.push('<span class="globe__satnote is-live">LACROSSE-5 · رادار انبارها فعال</span>');
			} else {
				parts.push(
					'<span class="globe__satnote">انبارهای موشکی دشمن پنهان‌اند.</span>' +
						'<button type="button" class="globe__buy" data-globe-buy="radar">ماهواره رادار لکروس · ' +
						money(data.radarSatellite.price) +
						'</button>',
				);
			}
		}
		sat.innerHTML = parts.join('');
	}

	function globeAnchorOf(id) {
		return globeCentroidOf(id);
	}

	function globeArcPoints(from, to, steps) {
		var a = [Math.cos(from[1]) * Math.sin(from[0]), Math.sin(from[1]), Math.cos(from[1]) * Math.cos(from[0])];
		var b = [Math.cos(to[1]) * Math.sin(to[0]), Math.sin(to[1]), Math.cos(to[1]) * Math.cos(to[0])];
		var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
		var angle = Math.acos(Math.max(-1, Math.min(1, dot)));
		var sin = Math.sin(angle);
		var out = [];
		for (var i = 0; i <= steps; i++) {
			var t = i / steps;
			var s1 = angle < 0.0001 ? 1 - t : Math.sin((1 - t) * angle) / sin;
			var s2 = angle < 0.0001 ? t : Math.sin(t * angle) / sin;
			var x = a[0] * s1 + b[0] * s2;
			var y = a[1] * s1 + b[1] * s2;
			var z = a[2] * s1 + b[2] * s2;
			out.push({ lon: Math.atan2(x, z), lat: Math.asin(Math.max(-1, Math.min(1, y))) });
		}
		return out;
	}

	function globeArcXY(arc, t, radius, cx, cy) {
		var n = arc.length;
		if (!n) return null;
		var idx = Math.max(0, Math.min(n - 1, t * (n - 1)));
		var lower = Math.floor(idx);
		var upper = Math.min(n - 1, lower + 1);
		var frac = idx - lower;
		var lon = arc[lower].lon + (arc[upper].lon - arc[lower].lon) * frac;
		var lat = arc[lower].lat + (arc[upper].lat - arc[lower].lat) * frac;
		var point = globeProject(lon, lat, radius, cx, cy);
		if (point[2] <= 0.02) return null;
		return point;
	}

	function globePathArc(ctx, arc, progress, radius, cx, cy, width, color, dash, alpha) {
		ctx.save();
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.globalAlpha = alpha;
		ctx.setLineDash(dash || []);
		ctx.beginPath();
		var drawing = false;
		for (var i = 0; i < arc.length; i++) {
			if (i / (arc.length - 1) > progress + 0.0001) break;
			var point = globeProject(arc[i].lon, arc[i].lat, radius, cx, cy);
			if (point[2] <= 0.02) {
				drawing = false;
				continue;
			}
			if (!drawing) {
				ctx.moveTo(point[0], point[1]);
				drawing = true;
			} else ctx.lineTo(point[0], point[1]);
		}
		ctx.stroke();
		ctx.restore();
	}

	/**
	 * Where each province of the game sits on the map: its real seat from the
	 * seed (lat/lon recorded per province), falling back to a seeded spiral
	 * inside the country's outline only when the seed never recorded one. These
	 * points then decide which real administrative region on the globe belongs
	 * to which province, and which of them is occupied.
	 */
	function globeProvinceSpots() {
		if (layer.spots) return layer.spots;
		var rings = globeRings();
		var centers = globeCentroids();
		if (!rings || !centers || !layer.data || !layer.data.provinces) return null;
		var spots = {};
		Object.keys(layer.data.provinces).forEach(function (id) {
			var polys = globeRingOf(id);
			var anchor = globeCentroidOf(id);
			var list = layer.data.provinces[id] || [];
			if (!polys || !anchor || !list.length) return;
			var placed = [];
			for (var i = 0; i < list.length; i++) {
				var at = null;
				var province = list[i];
				if (province.lon !== null && province.lat !== null && isFinite(province.lon) && isFinite(province.lat)) {
					// The seed's real coordinates win when they actually fall inside
					// the country's own rings; a stray point would grab far-away
					// regions in the nearest-centre match below.
					if (globeInsideRings(polys, province.lon, province.lat)) at = [province.lon, province.lat];
				}
				if (!at) {
					var seed = 17;
					var key = String(province.id || '');
					for (var s = 0; s < key.length; s++) seed = (seed * 37 + key.charCodeAt(s)) % 65521;
					for (var attempt = 0; attempt < 28; attempt++) {
						var angle = (seed % 628) / 100 + attempt * 2.39996;
						var step = 0.0045 + attempt * 0.0018;
						var lon = anchor[0] + step * Math.cos(angle) * 1.7;
						var lat = anchor[1] + step * Math.sin(angle);
						if (globeInsideRings(polys, lon, lat)) {
							at = [lon, lat];
							break;
						}
					}
				}
				placed.push({ province: province, at: at || anchor });
			}
			spots[id] = placed;
		});
		layer.spots = spots;
		return spots;
	}

	/**
	 * Real first-level divisions (Natural Earth) turned into radians once, with a
	 * centre for cheap culling. Drawn only when the globe is zoomed in far enough
	 * for borders to mean something, which also keeps phones smooth.
	 */
	function globeProvinceShapes() {
		if (layer.shapes) return layer.shapes;
		var source = layer.provinceSource;
		if (!source) return null;
		var shapes = [];
		var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';
		// Decodes the varint ring the server sent: signed deltas of hundredths of a
		// degree, back to the same flat [lon, lat, ...] chain the shapes want.
		function decodeRing(text) {
			var flat = [];
			var prevLon = 0;
			var prevLat = 0;
			var i = 0;
			while (i < text.length) {
				var values = [];
				for (var k = 0; k < 2; k++) {
					var v = 0;
					var scale = 1;
					for (;;) {
						var nibble = ALPHA.indexOf(text.charAt(i++));
						v += (nibble & 31) * scale;
						if (nibble & 32) scale *= 32;
						else break;
					}
					var magnitude = Math.floor(v / 2);
					values.push(v % 2 === 1 ? -magnitude : magnitude);
				}
				prevLon += values[0];
				prevLat += values[1];
				flat.push(prevLon / 100, prevLat / 100);
			}
			return flat;
		}

		Object.keys(source).forEach(function (id) {
			var list = source[id] || [];
			for (var p = 0; p < list.length; p++) {
				var rings = [];
				for (var r = 0; r < list[p].rings.length; r++) {
					var flat = decodeRing(list[p].rings[r]);
					var ring = new Float64Array(flat.length);
					for (var i = 0; i < flat.length; i += 2) {
						ring[i] = (flat[i] * Math.PI) / 180;
						ring[i + 1] = (flat[i + 1] * Math.PI) / 180;
					}
					rings.push(ring);
				}
				if (!rings.length) continue;
				var main = rings[0];
				var n = main.length / 2;
				var sx = 0;
				var sy = 0;
				var sz = 0;
				for (var k = 0; k < n; k++) {
					var cl = Math.cos(main[k * 2 + 1]);
					sx += cl * Math.sin(main[k * 2]);
					sy += Math.sin(main[k * 2 + 1]);
					sz += cl * Math.cos(main[k * 2]);
				}
				shapes.push({
					country: id,
					name: list[p].name,
					rings: rings,
					lon: Math.atan2(sx, sz),
					lat: Math.atan2(sy, Math.sqrt(sx * sx + sz * sz)),
					province: null
				});
			}
		});
		layer.shapes = shapes;
		layer.shapesTick = 0;
		return shapes;
	}

	/**
	 * Fetches what the war desk's province map is drawn from, then calls back once.
	 * A player who opens the war tab first has neither the outlines nor the
	 * province centres, and the map would silently stay a fallback ball.
	 */
	function globeMapWarm(done) {
		if (layer.data && layer.provinceSource) {
			done();
			return;
		}
		if (globe.warm) return;
		globe.warm = true;
		var start = Date.now();
		globeLayerLoad(true);
		globeLoad().then(function () {
			var tick = function () {
				if ((layer.data && layer.provinceSource) || Date.now() - start > 6000) {
					globe.warm = false;
					done();
					return;
				}
				window.setTimeout(tick, 250);
			};
			tick();
		});
	}

	/**
	 * The war desk's map of one country: its real provinces as clickable ground.
	 * A spinning ball of pins stood here before, so Herat could sit above Kabul
	 * and the only target was a pin the size of a fingernail; here every province
	 * keeps the area it really covers and the whole area is the button.
	 */
	function globeCountryMapSvg(countryId, pickedId) {
		var shapes = globeProvinceShapes();
		if (!shapes || !shapes.length) return '';
		var list = state.provincePicker || [];
		if (!list.length) return '';
		var spots = globeProvinceSpots();
		if (!spots) return '';
		var base = globeBaseId(countryId);
		var placed = spots[countryId] || spots[base];
		if (!placed || !placed.length) return '';
		var own = [];
		for (var i = 0; i < shapes.length; i += 1) {
			if (shapes[i].country === base || shapes[i].country === countryId) own.push(shapes[i]);
		}
		if (!own.length) return '';

		var minLon = Infinity;
		var maxLon = -Infinity;
		var minLat = Infinity;
		var maxLat = -Infinity;
		for (var s = 0; s < own.length; s += 1) {
			for (var r = 0; r < own[s].rings.length; r += 1) {
				var ring = own[s].rings[r];
				for (var k = 0; k < ring.length; k += 2) {
					if (ring[k] < minLon) minLon = ring[k];
					if (ring[k] > maxLon) maxLon = ring[k];
					if (ring[k + 1] < minLat) minLat = ring[k + 1];
					if (ring[k + 1] > maxLat) maxLat = ring[k + 1];
				}
			}
		}
		if (!isFinite(minLon) || !isFinite(minLat)) return '';
		var midLat = (minLat + maxLat) / 2;
		var squeeze = Math.max(0.15, Math.cos(midLat));
		var spanX = Math.max(1e-6, (maxLon - minLon) * squeeze);
		var spanY = Math.max(1e-6, maxLat - minLat);
		var WIDTH = 320;
		var PAD = 4;
		var height = Math.min(300, Math.max(110, (WIDTH * spanY) / spanX));

		var px = function (lon) {
			return PAD + (((lon - minLon) * squeeze) / spanX) * (WIDTH - PAD * 2);
		};
		var py = function (lat) {
			return PAD + ((maxLat - lat) / spanY) * (height - PAD * 2);
		};
		var pathOf = function (shape) {
			var d = '';
			for (var a = 0; a < shape.rings.length; a += 1) {
				var points = shape.rings[a];
				for (var b = 0; b < points.length; b += 2) {
					d += (b === 0 ? 'M' : 'L') + px(points[b]).toFixed(1) + ' ' + py(points[b + 1]).toFixed(1);
				}
				d += 'Z';
			}
			return d;
		};

		// Every real region goes to the province whose own centre is nearest, the
		// same way the globe colours an occupied province, so the map and the ball
		// never disagree about who holds what.
		var chunks = {};
		for (var p = 0; p < list.length; p += 1) chunks[list[p].id] = '';
		for (var s2 = 0; s2 < own.length; s2 += 1) {
			var shape = own[s2];
			var best = null;
			var bestGap = Infinity;
			for (var q = 0; q < placed.length; q += 1) {
				var at = placed[q].at;
				var dx = Math.cos(shape.lat) * (shape.lon - at[0]);
				var dy = shape.lat - at[1];
				var gap = dx * dx + dy * dy;
				if (gap < bestGap) {
					bestGap = gap;
					best = placed[q].province;
				}
			}
			if (best && chunks[best.id] !== undefined) chunks[best.id] += pathOf(shape);
		}

		var labels = list.length <= 12;
		var centres = list.map(function (province) {
			var at = null;
			for (var m = 0; m < placed.length; m += 1) {
				if (placed[m].province.id === province.id) at = placed[m].at;
			}
			return at;
		});
		// Province names sit a few units apart in a small country, so a label is
		// drawn only where it does not land on one already drawn; the picked and
		// the capital always keep theirs, and every shape stays a tap target.
		var taken = [];
		var place = function (province, picked) {
			if (!labels && !picked) return '';
			var at = centres[list.indexOf(province)];
			var x = at ? px(at[0]) : WIDTH / 2;
			var base = at ? py(at[1]) : height / 2;
			var fits = function (y) {
				for (var t = 0; t < taken.length; t += 1) {
					if (Math.abs(taken[t][0] - x) < 40 && Math.abs(taken[t][1] - y) < 8) return false;
				}
				return true;
			};
			var y = null;
			for (var o = 0; o < 5; o += 1) {
				var candidate = base + (o === 0 ? 0 : o % 2 ? 9 * Math.ceil(o / 2) : -9 * Math.ceil(o / 2));
				if (fits(candidate)) {
					y = candidate;
					break;
				}
			}
			if (y === null) {
				// The picked province keeps its name even over a neighbour's.
				if (!picked) return '';
				y = base;
			}
			taken.push([x, y]);
			return (
				'<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' +
				esc(province.nameFa) + (province.isCapital ? ' ★' : '') +
				'</text>'
			);
		};
		var body = '';
		var order = list.slice().sort(function (left, right) {
			var rank = function (province) {
				if (province.id === pickedId) return 0;
				return province.isCapital ? 1 : 2;
			};
			return rank(left) - rank(right);
		});
		for (var n = 0; n < order.length; n += 1) {
			var province = order[n];
			var picked = province.id === pickedId;
			var spot = centres[list.indexOf(province)];
			var name = esc(province.nameFa) + (province.isCapital ? ' ★' : '');
			body +=
				'<g class="pmap__prov' + (picked ? ' is-picked' : '') + '" data-action="pick-province" ' +
				'data-province="' + esc(province.id) + '" aria-label="' + name + '">' +
				(chunks[province.id]
					? '<path d="' + chunks[province.id] + '"></path>'
					: '<circle class="pmap__dot" cx="' + (spot ? px(spot[0]).toFixed(1) : WIDTH / 2) + '" cy="' +
						(spot ? py(spot[1]).toFixed(1) : height / 2) + '" r="9"></circle>') +
				place(province, picked) +
				'</g>';
		}
		return (
			'<svg class="pmap__svg" viewBox="0 0 ' + WIDTH + ' ' + height.toFixed(1) + '" ' +
			'preserveAspectRatio="xMidYMid meet" role="group" aria-label="نقشهٔ استان‌ها">' +
			body +
			'</svg>'
		);
	}

	function globeAssignProvinces(shapes, spots) {
		if (layer.shapesTick === layer.loadedAt) return;
		layer.shapesTick = layer.loadedAt;
		for (var i = 0; i < shapes.length; i++) shapes[i].province = null;
		Object.keys(spots).forEach(function (id) {
			var list = spots[id];
			for (var s = 0; s < list.length; s++) {
				var at = list[s].at;
				var found = null;
				for (var i = 0; i < shapes.length; i++) {
					if (shapes[i].country !== id && shapes[i].country !== globeBaseId(id)) continue;
					if (globeInsideRings([shapes[i].rings[0]], at[0], at[1])) {
						found = shapes[i];
						break;
					}
				}
				if (found) found.province = list[s].province;
				else {
					// A spot on a coast can fall just outside its simplified outline;
					// take the closest province of the same country instead of leaving
					// that province uncoloured.
					var nearest = null;
					var nearestD = 0.01;
					for (var j = 0; j < shapes.length; j++) {
						var candidate = shapes[j];
						if (candidate.country !== id && candidate.country !== globeBaseId(id)) continue;
						var dx = candidate.lon - at[0];
						var dy = candidate.lat - at[1];
						var gap = dx * dx + dy * dy;
						if (gap < nearestD) {
							nearestD = gap;
							nearest = candidate;
						}
					}
					if (nearest && !nearest.province) nearest.province = list[s].province;
				}
			}
		});
	}

	function globeDrawProvinces(ctx, cx, cy, radius) {
		if (!layer.filters.provinces) return;
		if (globe.zoom < 1.08) return;
		var shapes = globeProvinceShapes();
		if (!shapes) return;
		var spots = globeProvinceSpots();
		if (spots) globeAssignProvinces(shapes, spots);
		ctx.save();
		ctx.lineJoin = 'round';
		var border = globe.zoom > 2.4 ? 'rgba(198, 222, 244, 0.62)' : 'rgba(198, 222, 244, 0.36)';
		var width = globe.zoom > 2.4 ? 1.2 : 0.9;
		for (var i = 0; i < shapes.length; i++) {
			var shape = shapes[i];
			var center = globeProject(shape.lon, shape.lat, radius, cx, cy);
			if (center[2] < -0.08) continue;
			var province = shape.province;
			var occupied = province && province.occupiedBy;
			var country = globeCountryById(shape.country);
			var mine = state.me && country && country.ownerId === state.me.id;
			if (occupied || mine) {
				ctx.beginPath();
				for (var r = 0; r < shape.rings.length; r++) globeRingPath(ctx, shape.rings[r], radius, cx, cy, r === 0);
				ctx.fillStyle = occupied ? 'rgba(239, 68, 68, 0.45)' : 'rgba(255, 138, 61, 0.16)';
				ctx.fill();
			}
			ctx.strokeStyle = occupied ? 'rgba(255, 140, 140, 0.85)' : border;
			ctx.lineWidth = occupied ? width + 0.5 : width;
			for (var q = 0; q < shape.rings.length; q++) {
				ctx.beginPath();
				if (!globeRingPath(ctx, shape.rings[q], radius, cx, cy, true)) continue;
				ctx.stroke();
			}
			if (province && province.capital && center[2] > 0.05) {
				ctx.beginPath();
				ctx.arc(center[0], center[1], globe.zoom > 2.4 ? 2.6 : 2, 0, Math.PI * 2);
				ctx.fillStyle = mine ? GLOBE_PROVINCE_MINE : GLOBE_PROVINCE;
				ctx.fill();
			}
		}
		ctx.restore();
	}

	/** Traces one ring, breaking where it passes behind the horizon. */
	function globeRingPath(ctx, ring, radius, cx, cy, start) {
		var n = ring.length / 2;
		var drawing = false;
		var any = false;
		for (var i = 0; i < n; i++) {
			var point = globeProject(ring[i * 2], ring[i * 2 + 1], radius, cx, cy);
			if (point[2] <= 0) {
				drawing = false;
				continue;
			}
			if (!drawing) {
				ctx.moveTo(point[0], point[1]);
				drawing = true;
				any = true;
			} else ctx.lineTo(point[0], point[1]);
		}
		if (start) ctx.closePath();
		return any;
	}

	/** Small three-quarter-view sprites so a convoy reads as an object, not a dot. */
	function globeSprite(ctx, kind, x, y, heading, scale, tint) {
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(heading);
		ctx.scale(scale, scale);
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		if (kind === 'missile') {
			// A warhead in flight: a slim dart with swept fins, a white-hot nose and
			// a short flame, lit by a soft glow so it reads on both map colours.
			var flame = tint || '#fbbf24';
			ctx.beginPath();
			ctx.arc(0, 0, 2.9, 0, Math.PI * 2);
			ctx.globalAlpha = 0.16;
			ctx.fillStyle = flame;
			ctx.fill();
			ctx.globalAlpha = 1;
			ctx.beginPath();
			ctx.moveTo(-1.6, -0.5);
			ctx.lineTo(-3.7, 0);
			ctx.lineTo(-1.6, 0.5);
			ctx.closePath();
			ctx.globalAlpha = 0.8;
			ctx.fillStyle = flame;
			ctx.fill();
			ctx.globalAlpha = 1;
			ctx.beginPath();
			ctx.moveTo(2.9, 0);
			ctx.lineTo(0.4, 0.78);
			ctx.lineTo(-1.6, 0.78);
			ctx.lineTo(-1.6, -0.78);
			ctx.lineTo(0.4, -0.78);
			ctx.closePath();
			ctx.fillStyle = '#221607';
			ctx.fill();
			ctx.strokeStyle = flame;
			ctx.lineWidth = 0.5;
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(-0.9, 0.78);
			ctx.lineTo(-1.8, 1.55);
			ctx.lineTo(-1.8, 0.78);
			ctx.moveTo(-0.9, -0.78);
			ctx.lineTo(-1.8, -1.55);
			ctx.lineTo(-1.8, -0.78);
			ctx.closePath();
			ctx.fillStyle = flame;
			ctx.fill();
			ctx.beginPath();
			ctx.arc(2.3, 0, 0.42, 0, Math.PI * 2);
			ctx.fillStyle = '#fff7d6';
			ctx.fill();
		} else if (kind === 'sea') {
			ctx.beginPath();
			ctx.moveTo(5, 0);
			ctx.lineTo(1.8, 2.5);
			ctx.lineTo(-4, 2.1);
			ctx.lineTo(-4.4, 0);
			ctx.lineTo(-4, -2.1);
			ctx.lineTo(1.8, -2.5);
			ctx.closePath();
			ctx.fillStyle = '#0d2c40';
			ctx.fill();
			ctx.strokeStyle = '#38bdf8';
			ctx.lineWidth = 0.7;
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(-1.4, -1.5);
			ctx.lineTo(1.6, 0);
			ctx.lineTo(-1.4, 1.5);
			ctx.closePath();
			ctx.fillStyle = '#bae6fd';
			ctx.fill();
			ctx.beginPath();
			ctx.moveTo(-4.6, 0);
			ctx.lineTo(-8.2, 0);
			ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
			ctx.lineWidth = 0.9;
			ctx.stroke();
		} else if (kind === 'land') {
			ctx.beginPath();
			ctx.rect(-3.6, -1.8, 5.2, 3.2);
			ctx.fillStyle = '#3d2c08';
			ctx.fill();
			ctx.strokeStyle = '#fbbf24';
			ctx.lineWidth = 0.65;
			ctx.stroke();
			ctx.beginPath();
			ctx.rect(1.5, -1.3, 2.2, 2.4);
			ctx.fillStyle = '#fcd34d';
			ctx.fill();
			ctx.fillStyle = '#150e04';
			ctx.beginPath();
			ctx.arc(-2, 2, 0.85, 0, Math.PI * 2);
			ctx.arc(2.4, 2, 0.85, 0, Math.PI * 2);
			ctx.fill();
		} else if (kind === 'air') {
			ctx.beginPath();
			ctx.moveTo(5.4, 0);
			ctx.lineTo(-0.6, 1.1);
			ctx.lineTo(-1.6, 4.4);
			ctx.lineTo(-2.9, 4.4);
			ctx.lineTo(-2.2, 1.1);
			ctx.lineTo(-4.6, 0.9);
			ctx.lineTo(-4.6, -0.9);
			ctx.lineTo(-2.2, -1.1);
			ctx.lineTo(-2.9, -4.4);
			ctx.lineTo(-1.6, -4.4);
			ctx.lineTo(-0.6, -1.1);
			ctx.closePath();
			ctx.fillStyle = '#2e1065';
			ctx.fill();
			ctx.strokeStyle = '#c084fc';
			ctx.lineWidth = 0.65;
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(-4.8, 0);
			ctx.lineTo(-7.4, 0);
			ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
			ctx.lineWidth = 0.8;
			ctx.stroke();
		}
		ctx.restore();
	}

	function globeLaneOf(ship, from, to) {
		var route = ship.route;
		var lane;
		if (route && route.length > 1) {
			lane = [];
			for (var i = 0; i < route.length; i++) {
				lane.push({ lon: (route[i][0] * Math.PI) / 180, lat: (route[i][1] * Math.PI) / 180 });
			}
		} else lane = globeArcPoints(from, to, 44);
		var total = 0;
		lane[0].cum = 0;
		for (var j = 1; j < lane.length; j++) {
			var dLon = lane[j].lon - lane[j - 1].lon;
			while (dLon > Math.PI) dLon -= Math.PI * 2;
			while (dLon < -Math.PI) dLon += Math.PI * 2;
			var dLat = lane[j].lat - lane[j - 1].lat;
			total += Math.sqrt(dLat * dLat + dLon * dLon * Math.cos((lane[j].lat + lane[j - 1].lat) / 2));
			lane[j].cum = total;
		}
		lane.total = total;
		return lane;
	}

	function globeLaneXY(lane, t, radius, cx, cy) {
		var target = (lane.total || 0) * Math.max(0, Math.min(1, t));
		var i = 1;
		while (i < lane.length - 1 && lane[i].cum < target) i++;
		var a = lane[i - 1];
		var b = lane[i];
		var span = b.cum - a.cum;
		var f = span > 0 ? (target - a.cum) / span : 0;
		var lon = a.lon + (b.lon - a.lon) * f;
		var lat = a.lat + (b.lat - a.lat) * f;
		var point = globeProject(lon, lat, radius, cx, cy);
		if (point[2] <= 0.02) return null;
		return point;
	}

	function globePathLane(ctx, lane, progress, radius, cx, cy, width, color, dash, alpha) {
		ctx.save();
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.globalAlpha = alpha;
		ctx.setLineDash(dash || []);
		ctx.beginPath();
		var drawing = false;
		var limit = (lane.total || 0) * progress;
		for (var i = 0; i < lane.length; i++) {
			if (lane[i].cum > limit + 0.0001) break;
			var point = globeProject(lane[i].lon, lane[i].lat, radius, cx, cy);
			if (point[2] <= 0.02) {
				drawing = false;
				continue;
			}
			if (!drawing) {
				ctx.moveTo(point[0], point[1]);
				drawing = true;
			} else ctx.lineTo(point[0], point[1]);
		}
		// A simplified lane has long stretches between vertices; end the solid
		// line on the interpolated dot, not on the last vertex behind it.
		if (drawing && progress > 0 && progress < 1) {
			var tip = globeLaneXY(lane, progress, radius, cx, cy);
			if (tip) ctx.lineTo(tip[0], tip[1]);
		}
		ctx.stroke();
		ctx.restore();
	}

	function globeConvoys(ctx, cx, cy, radius, nowSec) {
		var list = (layer.data && layer.data.shipments) || [];
		for (var i = 0; i < list.length; i++) {
			var ship = list[i];
			if (!layer.filters[ship.mode]) continue;
			var from = globeAnchorOf(ship.from);
			var to = globeAnchorOf(ship.to);
			if (!from || !to) continue;
			var lane = globeLaneOf(ship, from, to);
			var span = ship.arriveAt - ship.departAt;
			var t = span > 0 ? (nowSec - ship.departAt) / span : 1;
			t = Math.max(0, Math.min(1, t));
			var color = GLOBE_MODE_COLOR[ship.mode] || GLOBE_PROVINCE;
			if (layer.filters.routes) {
				globePathLane(ctx, lane, 1, radius, cx, cy, 1.1, color, [3, 4], 0.3);
				globePathLane(ctx, lane, t, radius, cx, cy, 1.9, color, [], 0.9);
			}
			var point = globeLaneXY(lane, t, radius, cx, cy);
			if (!point) continue;
			var ahead = globeLaneXY(lane, Math.min(1, t + 0.02), radius, cx, cy);
			var heading = ahead ? Math.atan2(ahead[1] - point[1], ahead[0] - point[0]) : 0;
			globeSprite(ctx, ship.mode, point[0], point[1], heading, Math.min(radius / 170, 1.6));
		}
	}

	/** Where a salvo is aimed: the site the server named, else the country's middle. */
	function globeStrikeTarget(strike) {
		if (typeof strike.toLat === 'number' && typeof strike.toLon === 'number') {
			return [(strike.toLon * Math.PI) / 180, (strike.toLat * Math.PI) / 180];
		}
		return globeAnchorOf(strike.to.id);
	}

	/** A landing: a white flash, two expanding rings and sparks that fade away. */
	function globeBlast(ctx, x, y, age, size, color) {
		var life = Math.max(0, Math.min(1, age / GLOBE_BLAST_SECONDS));
		var grow = 0.3 + life * 1.05;
		ctx.save();
		ctx.globalAlpha = 1 - life * life;
		var core = size * grow;
		var grad = ctx.createRadialGradient(x, y, 0, x, y, core);
		grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
		grad.addColorStop(0.45, 'rgba(255, 236, 170, 0.9)');
		grad.addColorStop(1, 'rgba(255, 180, 80, 0)');
		ctx.beginPath();
		ctx.arc(x, y, core, 0, Math.PI * 2);
		ctx.fillStyle = grad;
		ctx.fill();
		ctx.beginPath();
		ctx.arc(x, y, size * (grow + 0.35), 0, Math.PI * 2);
		ctx.strokeStyle = color;
		ctx.lineWidth = Math.max(1.2, size * 0.22 * (1 - life));
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(x, y, size * (grow + 0.9), 0, Math.PI * 2);
		ctx.strokeStyle = color;
		ctx.globalAlpha = (1 - life) * 0.45;
		ctx.lineWidth = Math.max(1, size * 0.12 * (1 - life));
		ctx.stroke();
		ctx.globalAlpha = 1 - life;
		for (var s = 0; s < 6; s++) {
			var angle = (Math.PI * 2 * s) / 6 + life * 0.7;
			var reach = size * (0.5 + life * 2.1);
			ctx.beginPath();
			ctx.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, Math.max(1, size * 0.1 * (1 - life)), 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		}
		ctx.restore();
	}

	/**
	 * Missiles on the map: a dashed great-circle from the silo to the target,
	 * with the warhead where it is right now and a short smoke tail behind it.
	 * A warhead that has arrived is gone; only its fireball stays for a moment.
	 */
	function globeMissiles(ctx, cx, cy, radius, nowSec) {
		if (!layer.filters.missiles) return;
		var list = (layer.data && layer.data.missiles) || [];
		// A marker is a screen-size symbol, not a piece of the globe: it may grow a
		// little with zoom, but must never turn into a blimp or a continent.
		var icon = Math.min(2.2, 1.4 + radius / 1200);
		var blast = Math.max(10, Math.min(28, radius * 0.05));
		for (var i = 0; i < list.length; i++) {
			var strike = list[i];
			var from = globeAnchorOf(strike.from.id);
			var to = globeStrikeTarget(strike);
			if (!from || !to) continue;
			var lane = globeLaneOf({}, from, to);
			var color = strike.incoming && !strike.own ? '#f87171' : '#fbbf24';
			if (strike.resolved || nowSec >= strike.arriveAt) {
				var age = Math.max(0, nowSec - strike.arriveAt);
				if (age > GLOBE_BLAST_SECONDS) continue;
				// Even a target right on the limb explodes: step back along the lane
				// until a visible point turns up, instead of dropping the fireball.
				var hit = null;
				for (var k = 1; k > 0.9 && !hit; k -= 0.01) hit = globeLaneXY(lane, k, radius, cx, cy);
				if (hit) globeBlast(ctx, hit[0], hit[1], age, blast, color);
				continue;
			}
			var span = strike.arriveAt - strike.launchedAt;
			var t = span > 0 ? (nowSec - strike.launchedAt) / span : 1;
			t = Math.max(0, Math.min(1, t));
			globePathLane(ctx, lane, t, radius, cx, cy, 1.2, color, [2, 3], 0.7);
			var point = globeLaneXY(lane, t, radius, cx, cy);
			if (!point) continue;
			var ahead = globeLaneXY(lane, Math.min(1, t + 0.01), radius, cx, cy);
			var heading = ahead ? Math.atan2(ahead[1] - point[1], ahead[0] - point[0]) : 0;
			var tail = globeLaneXY(lane, Math.max(0, t - 0.05), radius, cx, cy);
			ctx.save();
			if (tail) {
				ctx.strokeStyle = color;
				ctx.globalAlpha = 0.3;
				ctx.lineWidth = Math.max(1, radius / 190);
				ctx.beginPath();
				ctx.moveTo(tail[0], tail[1]);
				ctx.lineTo(point[0], point[1]);
				ctx.stroke();
			}
			ctx.restore();
			globeSprite(ctx, 'missile', point[0], point[1], heading, icon, color);
		}
	}

	/**
	 * Focus mode: zoom the globe onto one country and pin its strategic sites.
	 * The fit uses the country's own outline, so a country fills the canvas even
	 * when its sites are few, missing, or seeded without coordinates.
	 */
	function globeFocusCountry(countryId, keepView) {
		if (!countryId) return;
		state.globeFocus = { countryId: countryId, nameFa: '', sites: [], silos: [], loading: true };
		globeWheelClose();
		globeFocusBar();
		api('/countries/' + encodeURIComponent(countryId) + '/sites')
			.then(function (data) {
				if (!state.globeFocus || state.globeFocus.countryId !== countryId) return;
				state.globeFocus.sites = data.sites || [];
				state.globeFocus.silos = data.silos || [];
				state.globeFocus.services = data.services || null;
				state.globeFocus.nameFa = data.country ? data.country.nameFa : countryId;
				state.globeFocus.loading = false;
				if (!keepView) globeFocusFit();
				globeFocusBar();
			})
			.catch(function (error) {
				state.globeFocus = null;
				globeFocusBar();
				toast(errText(error), 'error');
			});
	}

	function globeReloadSites() {
		var focus = state.globeFocus;
		if (!focus) return;
		api('/countries/' + encodeURIComponent(focus.countryId) + '/sites')
			.then(function (data) {
				if (!state.globeFocus || state.globeFocus.countryId !== focus.countryId) return;
				state.globeFocus.sites = data.sites || [];
				state.globeFocus.silos = data.silos || [];
				state.globeFocus.services = data.services || null;
				state.globeFocus.nameFa = data.country ? data.country.nameFa : focus.countryId;
				state.globeFocus.loading = false;
				globeFocusBar();
			})
			.catch(function () {});
	}

	function globeFocusFit() {
		var focus = state.globeFocus;
		if (!focus) return;
		var minLat = 90;
		var maxLat = -90;
		var minLon = 180;
		var maxLon = -180;
		var seen = 0;
		function addPoint(lat, lon) {
			if (!isFinite(lat) || !isFinite(lon)) return;
			// A site seeded without coordinates sits at null island; skipping it
			// keeps one bad row from dragging the whole country off the canvas.
			if (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001) return;
			minLat = Math.min(minLat, lat);
			maxLat = Math.max(maxLat, lat);
			minLon = Math.min(minLon, lon);
			maxLon = Math.max(maxLon, lon);
			seen += 1;
		}
		// The outline is what has to fill the screen: a country is bigger than the
		// handful of sites it happens to name.
		var rings = globeRings();
		var polys = rings && globeRingOf(focus.countryId);
		if (polys) {
			for (var p = 0; p < polys.length; p += 1) {
				var ring = polys[p];
				for (var i = 0; i < ring.length; i += 2) {
					addPoint((ring[i + 1] * 180) / Math.PI, (ring[i] * 180) / Math.PI);
				}
			}
		}
		var sites = focus.sites || [];
		for (var s = 0; s < sites.length; s += 1) addPoint(sites[s].lat, sites[s].lon);
		if (!seen) return;
		var centerLat = (minLat + maxLat) / 2;
		var centerLon = (minLon + maxLon) / 2;
		var spanLat = (((maxLat - minLat) * Math.PI) / 180) * 1.25;
		var spanLon = (((maxLon - minLon) * Math.PI) / 180) * Math.cos((centerLat * Math.PI) / 180) * 1.25;
		var span = Math.max(0.02, spanLat, spanLon);
		// A wide screen reads the country across its width; a phone reads it across
		// the short side, so the phone fit keeps a little more air at the edges.
		var aspect = globe.width > 0 && globe.height > 0 ? globe.width / globe.height : 1;
		var fit = aspect > 1.2 ? 1.05 : 1.15;
		globe.yaw = (-centerLon * Math.PI) / 180;
		globe.pitch = Math.max(-1.15, Math.min(1.15, (centerLat * Math.PI) / 180));
		// A focused country is read, not flown over: the zoom stops well short of the
		// old ceiling so the country still sits in its neighbourhood, and the map
		// holds still until the player moves it.
		globe.zoom = Math.max(1.6, Math.min(6, (fit / span) * 1.6));
		globe.panX = 0;
		globe.panY = 0;
	}

	function globeUnfocus() {
		state.globeFocus = null;
		globe.zoom = 1;
		globe.panX = 0;
		globe.panY = 0;
		globeFocusBar();
	}

	function globeFocusBar() {
		var bar = document.getElementById('globe-focusbar');
		if (!bar) return;
		var focus = state.globeFocus;
		if (!focus) {
			bar.hidden = true;
			bar.innerHTML = '';
			return;
		}
		bar.hidden = false;
		var centers = 0;
		var ports = 0;
		for (var i = 0; i < focus.sites.length; i++) {
			if (focus.sites[i].kind === 'barracks') continue;
			centers += 1;
			if (focus.sites[i].kind === 'port') ports += 1;
		}
		var order = ['port', 'refinery', 'power-plant', 'airport', 'water', 'telecom', 'hospital', 'university', 'factory', 'dam', 'rail', 'capital', 'barracks'];
		var sorted = focus.sites.slice().sort(function (left, right) {
			var a = order.indexOf(left.kind);
			var b = order.indexOf(right.kind);
			if (a !== b) return a - b;
			return (left.health || 0) - (right.health || 0);
		});
		var chips = '';
		for (var s = 0; s < (focus.silos || []).length; s++) {
			var silo = focus.silos[s];
			chips +=
				'<button type="button" class="globe__site is-silo" data-action="open-silo" data-silo="' + esc(silo.id) + '">' +
				'<i style="background:' + (silo.mine ? '#4ade80' : '#f43f5e') + '"></i>' +
				'<span>انبار موشکی · ' + fmt.format(silo.stored) + '/' + fmt.format(silo.capacity) + '</span>' +
				'</button>';
		}
		for (var j = 0; j < sorted.length; j++) {
			var site = sorted[j];
			// One chip per site: several provinces call their airport just "فرودگاه",
			// and collapsing them into "×5" left the other four with no way in.
			chips +=
				'<button type="button" class="globe__site" data-action="open-site" data-site="' + esc(site.id) + '">' +
				'<i style="background:' + (SITE_COLORS[site.kind] || '#94a3b8') + '"></i>' +
				'<span>' + esc(site.nameFa) +
				(site.provinceFa ? '<em class="globe__siteprov">' + esc(site.provinceFa) + '</em>' : '') +
				'</span>' +
				'</button>';
		}
		var servicesLine = '';
		var services = focus.services;
		if (services && !focus.loading) {
			var weakest = (services.standing || [])
				.filter(function (entry) { return entry.count > 0 && entry.healthPct < 100; })
				.sort(function (left, right) { return left.healthPct - right.healthPct; })
				.slice(0, 3)
				.map(function (entry) { return entry.nameFa + ' ' + fmt.format(entry.healthPct) + '٪'; });
			servicesLine =
				'<span class="globe__focusmeta">' +
				(weakest.length ? 'خدمات ناقص: ' + weakest.join(' · ') : 'همهٔ خدمات برقرار') +
				(services.happiness < 0 ? ' · رضایت ' + fmt.format(services.happiness) : '') +
				(services.sea ? '' : ' · بدون بندر') +
				(services.air ? '' : ' · بدون فرودگاه') +
				'</span>';
		}
		bar.innerHTML =
			'<span class="globe__focusname">فوکوس: ' + esc(focus.nameFa || focus.countryId) + '</span>' +
			'<span class="globe__focusmeta">' + (focus.loading ? 'در حال خواندن مراکز…' : fmt.format(centers) + ' مرکز مهم · ' + fmt.format(ports) + ' بندر' + ((focus.silos || []).length ? ' · ' + fmt.format(focus.silos.length) + ' انبار موشکی' : '')) + '</span>' +
			servicesLine +
			'<button type="button" class="globe__buy" data-action="unfocus">خروج از فوکوس</button>' +
			(focus.loading ? '' : '<div class="globe__sites">' + chips + '</div>');
	}

	var SITE_COLORS = {
		capital: '#fbbf24',
		port: '#38bdf8',
		refinery: '#fb923c',
		'power-plant': '#facc15',
		airport: '#a78bfa',
		water: '#22d3ee',
		telecom: '#34d399',
		hospital: '#f87171',
		university: '#93c5fd',
		factory: '#cbd5e1',
		dam: '#2dd4bf',
		rail: '#c4b5fd',
		barracks: '#ef4444'
	};
	var ICON_GLYPH = {
		capital: '★',
		refinery: '⛽',
		'power-plant': '⚡',
		airport: '✈',
		water: '💧',
		telecom: '📡',
		hospital: '✚',
		university: '🎓',
		factory: '🏭',
		dam: '≈',
		rail: '🚆',
		barracks: '⛨'
	};

	function globeFreeAt(taken, lon, lat, gap) {
		for (var t = 0; t < taken.length; t++) {
			var dLon = taken[t][0] - lon;
			dLon -= Math.round(dLon / (Math.PI * 2)) * Math.PI * 2;
			var dLat = taken[t][1] - lat;
			if (dLon * dLon + dLat * dLat < gap * gap) return false;
		}
		return true;
	}

	/**
	 * Two sites seeded from the same province centre would sit on the same pixel.
	 * Walk a small ring around the point until a spot is free, keeping the icon
	 * inside the country outline; a country too small for that keeps the overlap
	 * rather than pushing a marker into the sea.
	 */
	function globeSpreadMarker(polys, taken, lon, lat, gap) {
		if (globeFreeAt(taken, lon, lat, gap)) return [lon, lat];
		for (var ring = 1; ring <= 12; ring++) {
			for (var step = 0; step < 24; step++) {
				var angle = (step / 24) * Math.PI * 2 + ring * 0.3;
				var cLat = Math.max(-1.45, Math.min(1.45, lat + Math.sin(angle) * gap * ring));
				var cLon = lon + Math.cos(angle) * gap * ring;
				cLon -= Math.round(cLon / (Math.PI * 2)) * Math.PI * 2;
				if (!globeInsideRings(polys, cLon, cLat)) continue;
				if (!globeFreeAt(taken, cLon, cLat, gap)) continue;
				return [cLon, cLat];
			}
		}
		return [lon, lat];
	}

	/**
	 * The port marker is a tiny pier drawn in vector instead of a glyph: a deck
	 * resting on two pilings with a wave underneath, so it reads as "dock" and
	 * not as a generic ship.
	 */
	function globeDrawPier(ctx, x, y, badge) {
		var deck = badge * 1.2;
		var p = badge * 0.5;
		ctx.lineCap = 'round';
		ctx.lineWidth = Math.max(1.4, badge / 4.5);
		ctx.strokeStyle = '#08111d';
		ctx.beginPath();
		ctx.moveTo(x - deck / 2, y - p * 0.4);
		ctx.lineTo(x + deck / 2, y - p * 0.4);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(x - deck / 2 + ctx.lineWidth, y - p * 0.4);
		ctx.lineTo(x - deck / 2 + ctx.lineWidth, y + p * 0.6);
		ctx.moveTo(x + deck / 2 - ctx.lineWidth, y - p * 0.4);
		ctx.lineTo(x + deck / 2 - ctx.lineWidth, y + p * 0.6);
		ctx.stroke();
		ctx.lineWidth = Math.max(1, badge / 6);
		ctx.beginPath();
		ctx.moveTo(x - deck / 2, y + p * 0.85);
		ctx.quadraticCurveTo(x - deck / 4, y + p * 0.45, x, y + p * 0.85);
		ctx.quadraticCurveTo(x + deck / 4, y + p * 1.25, x + deck / 2, y + p * 0.85);
		ctx.stroke();
	}

	function globeDrawSites(ctx, cx, cy, radius) {
		var focus = state.globeFocus;
		if (!focus) return;
		var sites = focus.sites || [];
		var rings = globeRings();
		var outline = rings && globeRingOf(focus.countryId);
		var placed = [];
		var gap = 15 / Math.max(1, radius);
		// The spread is laid out once, at the zoom the focus opened with, and the
		// cache keeps it: a zoom that re-ran the spread with a new pixel gap would
		// shove every icon somewhere else while the user is reading the map.
		var signature = focus.countryId + '|' + sites.length;
		for (var w = 0; w < sites.length; w++) signature += '|' + sites[w].id + ':' + sites[w].health;
		if (globe.sitesCache && globe.sitesCache.signature === signature) {
			placed = globe.sitesCache.placed;
		} else {
			var taken = [];
			for (var i = 0; i < sites.length; i++) {
				var site = sites[i];
				var lon = (site.lon * Math.PI) / 180;
				var lat = (site.lat * Math.PI) / 180;
				if (outline) {
					var spot = globeRelocateMarker(outline, lon, lat, site.kind === 'port');
					lon = spot[0];
					lat = spot[1];
					var spread = globeSpreadMarker(outline, taken, lon, lat, gap);
					lon = spread[0];
					lat = spread[1];
				}
				taken.push([lon, lat]);
				placed.push({ kind: site.kind, lon: lon, lat: lat, health: site.health, site: site });
			}
			globe.sitesCache = { signature: signature, placed: placed };
		}
		for (var p = 0; p < placed.length; p++) {
			var icon = ICON_GLYPH[placed[p].kind] || '•';
			var point = globeProject(placed[p].lon, placed[p].lat, radius, cx, cy);
			if (!point || point[2] <= 0.08) continue;
			var glyphSize = Math.max(7, Math.min(11, radius / 55));
			var badge = glyphSize * 0.85;
			var healthy = placed[p].health > 40;
			var colour = SITE_COLORS[placed[p].kind] || '#e2e8f0';
			ctx.save();
			ctx.globalAlpha = healthy ? 1 : 0.65;
			ctx.shadowColor = 'rgba(4, 9, 16, 0.6)';
			ctx.shadowBlur = 6;
			ctx.shadowOffsetY = 1.5;
			ctx.beginPath();
			ctx.arc(point[0], point[1], badge, 0, Math.PI * 2);
			ctx.fillStyle = colour;
			ctx.fill();
			ctx.shadowColor = 'transparent';
			ctx.shadowBlur = 0;
			ctx.shadowOffsetY = 0;
			ctx.lineWidth = Math.max(1, badge / 5);
			ctx.strokeStyle = placed[p].health > 0 ? 'rgba(8, 14, 22, 0.88)' : '#f43f5e';
			ctx.stroke();
			ctx.font = '600 ' + glyphSize + 'px sans-serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillStyle = '#08111d';
			if (placed[p].kind === 'port') {
				globeDrawPier(ctx, point[0], point[1], badge);
			} else {
				ctx.fillText(icon, point[0], point[1] + glyphSize * 0.04);
			}
			ctx.restore();
		}
		globe.sitesPlaced = placed;
		// Silos are drawn last and biggest: a hollow triangle, the map symbol
		// for a missile launch site, so they read apart from the dot sites.
		var silos = focus.silos || [];
		var siloSize = Math.max(4.5, Math.min(9, radius / 70));
		for (var j = 0; j < silos.length; j++) {
			var silo = silos[j];
			var spot = globeProject((silo.lon * Math.PI) / 180, (silo.lat * Math.PI) / 180, radius, cx, cy);
			if (!spot || spot[2] <= 0.08) continue;
			ctx.save();
			ctx.globalAlpha = silo.mine ? 1 : 0.85;
			ctx.translate(spot[0], spot[1]);
			ctx.beginPath();
			ctx.moveTo(0, -siloSize);
			ctx.lineTo(siloSize, siloSize);
			ctx.lineTo(-siloSize, siloSize);
			ctx.closePath();
			ctx.fillStyle = silo.mine ? '#4ade80' : '#f43f5e';
			ctx.globalAlpha *= 0.35;
			ctx.fill();
			ctx.globalAlpha = silo.mine ? 1 : 0.85;
			ctx.lineWidth = Math.max(1.2, siloSize / 3.2);
			ctx.strokeStyle = silo.mine ? '#4ade80' : '#f43f5e';
			ctx.stroke();
			ctx.restore();
		}
	}

	function globeNearbySite(px, py) {
		var focus = state.globeFocus;
		if (!focus || !focus.sites.length) return null;
		var view = globeView();
		var best = null;
		// A marker is about eight pixels wide on a phone, so the tap area around it
		// is a third of a finger rather than the glyph itself.
		var bestDistance = 30 * 30;
		var placed = globe.sitesPlaced || [];
		for (var i = 0; i < placed.length; i++) {
			var site = placed[i];
			var point = globeProject(site.lon, site.lat, view.radius, view.cx, view.cy);
			if (!point || point[2] <= 0.08) continue;
			var dx = point[0] - px;
			var dy = point[1] - py;
			var distance = dx * dx + dy * dy;
			if (distance < bestDistance) {
				bestDistance = distance;
				best = site;
			}
		}
		return best ? best.site || best : null;
	}

	/**
	 * Ground armies on the map. Your own lift runs its lane with the vehicle it
	 * really uses; everyone else's is a red contact, and only if you bought the
	 * reconnaissance satellite — no route, no destination, no name.
	 */
	function globeGround(ctx, cx, cy, radius, nowSec) {
		var ground = layer.data && layer.data.ground;
		if (!ground) return;
		var list = (ground.units || []).concat(ground.reconOwned ? (ground.contacts || []) : []);
		for (var i = 0; i < list.length; i++) {
			var unit = list[i];
			if (!unit.from || !unit.to) continue;
			var lane = globeLaneOf({ route: [unit.from, unit.to] }, [unit.from[0], unit.from[1]], [unit.to[0], unit.to[1]]);
			var span = unit.arriveAt - unit.departAt;
			var t = span > 0 ? (nowSec - unit.departAt) / span : 1;
			t = Math.max(0, Math.min(1, t));
			var point = globeLaneXY(lane, t, radius, cx, cy);
			if (!point) continue;
			var ahead = globeLaneXY(lane, Math.min(1, t + 0.02), radius, cx, cy);
			var heading = ahead ? Math.atan2(ahead[1] - point[1], ahead[0] - point[0]) : 0;
			if (unit.mine) {
				if (layer.filters.routes) globePathLane(ctx, lane, 1, radius, cx, cy, 1, '#f97316', [3, 5], 0.25);
				var kind = unit.mode === 'helicopter' ? 'air' : unit.mode === 'carrier' ? 'sea' : 'land';
				globeSprite(ctx, kind, point[0], point[1], heading, Math.min(radius / 220, 1.4));
			} else {
				ctx.save();
				ctx.translate(point[0], point[1]);
				ctx.rotate(heading);
				ctx.fillStyle = '#ef4444';
				ctx.strokeStyle = 'rgba(254, 202, 202, 0.9)';
				ctx.lineWidth = 0.8;
				ctx.beginPath();
				ctx.moveTo(3.4, 0);
				ctx.lineTo(0, 2.4);
				ctx.lineTo(-3.4, 0);
				ctx.lineTo(0, -2.4);
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
				ctx.restore();
			}
		}
	}

	function globeDrawTraffic(ctx, cx, cy, radius, nowSec) {
		if (!layer.data) return;
		globeConvoys(ctx, cx, cy, radius, nowSec);
		globeGround(ctx, cx, cy, radius, nowSec);
		globeMissiles(ctx, cx, cy, radius, nowSec);
	}

	// ---- Early warning radar -------------------------------------------------

	// Kept in radians like the rest of the globe; degrees only at the API edge.
	var radar = {
		setup: null,
		loading: false,
		on: false,
		lon: 0,
		lat: 0,
		defenseId: 'defense_2',
		ok: false,
		busy: false
	};

	function radarDegrees(value) {
		return (value * 180) / Math.PI;
	}

	function radarAllowed() {
		var allowed = {};
		var list = (radar.setup && radar.setup.countries) || [];
		for (var i = 0; i < list.length; i++) allowed[list[i].id] = list[i];
		return allowed;
	}

	function radarSpotAt(lon, lat) {
		var rings = globeRings();
		if (!rings) return null;
		var allowed = radarAllowed();
		var ids = Object.keys(allowed);
		for (var i = 0; i < ids.length; i++) {
			var polys = globeRingOf(ids[i]);
			if (polys && globeInsideRings(polys, lon, lat)) return allowed[ids[i]];
		}
		return null;
	}

	function radarNote(text) {
		var hint = document.getElementById('globe-hint');
		if (hint) {
			hint.hidden = false;
			hint.textContent = text;
		}
	}

	function radarValidate() {
		radar.ok = !!radarSpotAt(radar.lon, radar.lat);
		var okBtn = document.querySelector('[data-radar="ok"]');
		if (okBtn) okBtn.disabled = !radar.ok || radar.busy;
		radarNote(
			radar.ok
				? 'رادار را بکش یا فلش‌ها را بزن · تیک برای ساخت'
				: 'اینجا مجاز نیست؛ رادار را روی ناحیهٔ سبز بکش',
		);
	}

	function radarPad(x, y) {
		var pad = document.getElementById('globe-radar');
		var act = document.getElementById('globe-radaract');
		if (!pad) return;
		pad.hidden = !radar.on;
		if (act) act.hidden = !radar.on;
		if (!radar.on) return;
		pad.style.left = x + 'px';
		pad.style.top = y + 'px';
		if (!act) return;
		// The two buttons ride just under the dish, kept inside the map so they
		// are never cut off by the edge of the globe or the bottom bar.
		var width = globe.canvas ? globe.canvas.clientWidth : 360;
		var height = globe.canvas ? globe.canvas.clientHeight : 320;
		act.style.left = Math.max(58, Math.min(x, width - 58)) + 'px';
		act.style.top = Math.max(44, Math.min(y + 78, height - 58)) + 'px';
	}

	function radarStart() {
		var list = (radar.setup && radar.setup.countries) || [];
		if (!list.length) {
			toast('کشوری نداری که رادار در آن بگذاری.', 'error');
			return;
		}
		var anchor = globeAnchor(globeRingOf(list[0].id) || []) || [0, 0];
		radar.lon = anchor[0];
		radar.lat = anchor[1];
		radar.on = true;
		radar.busy = false;
		globeWheelClose();
		// Face the station: the globe turns so the dish is in the middle of the view.
		globe.yaw = -radar.lon;
		globe.pitch = radar.lat;
		globe.panX = 0;
		globe.panY = 0;
		if (globe.zoom < 2) globe.zoom = 2;
		if (globe.canvas) globe.canvas.style.cursor = 'grab';
		radarValidate();
		var card = document.getElementById('globe-card');
		if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	function radarCancel() {
		radar.on = false;
		radar.busy = false;
		var pad = document.getElementById('globe-radar');
		if (pad) pad.hidden = true;
		var act = document.getElementById('globe-radaract');
		if (act) act.hidden = true;
		radarNote('با دو انگشت بزرگ کن · بکش تا بچرخد · روی کشور بزن');
	}

	function radarConfirm() {
		if (!radar.ok || radar.busy) {
			toast('اول یک نقطهٔ سبز را انتخاب کن.', 'error');
			return;
		}
		radar.busy = true;
		radarValidate();
		api('/radars', {
			method: 'POST',
			body: { lat: radarDegrees(radar.lat), lon: radarDegrees(radar.lon), defenseItemId: radar.defenseId }
		})
			.then(function () {
				radar.busy = false;
				radar.on = false;
				toast('رادار ساخته شد؛ حالا هر موشکی که به کشورت برسد از دایرهٔ آن می‌گذرد.');
				radarCancel();
				radarLoad();
			})
			.catch(function (error) {
				radar.busy = false;
				radarValidate();
				toast(errText(error), 'error');
			});
	}

	function radarNudge(how) {
		var step = 0.25 / Math.max(1, globe.zoom);
		var rad = Math.PI / 180;
		if (how === 'n') radar.lat += step * rad;
		if (how === 's') radar.lat -= step * rad;
		if (how === 'e') radar.lon += step * rad;
		if (how === 'w') radar.lon -= step * rad;
		radar.lat = Math.max(-1.45, Math.min(1.45, radar.lat));
		radarValidate();
	}

	function radarPlaceAt(px, py) {
		var view = globeView();
		var target = globeUnproject(px, py, view.radius, view.cx, view.cy);
		if (!target) return;
		radar.lon = target[0];
		radar.lat = target[1];
		radarValidate();
	}

	function radarRing(lon, lat, km) {
		var points = [];
		var d = km / 6371;
		for (var b = 0; b < 120; b++) {
			var bearing = (b / 120) * Math.PI * 2;
			var lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(bearing));
			var lon2 = lon + Math.atan2(Math.sin(bearing) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
			points.push([lon2, lat2]);
		}
		return points;
	}

	/** Paint the borders the dish may stand in, so the choice is visible. */
	function globeDrawRadarZones(ctx, cx, cy, radius) {
		var rings = globeRings();
		if (!rings) return;
		var allowed = radarAllowed();
		var ids = Object.keys(allowed);
		ctx.save();
		ctx.lineJoin = 'round';
		for (var i = 0; i < ids.length; i++) {
			var polys = globeRingOf(ids[i]);
			if (!polys) continue;
			for (var p = 0; p < polys.length; p++) {
				var ring = polys[p];
				var n = ring.length / 2;
				var visible = false;
				ctx.beginPath();
				for (var k = 0; k < n; k++) {
					var point = globeProject(ring[k * 2], ring[k * 2 + 1], radius, cx, cy);
					if (point[2] > 0) visible = true;
					if (k === 0) ctx.moveTo(point[0], point[1]);
					else ctx.lineTo(point[0], point[1]);
				}
				if (!visible) continue;
				ctx.closePath();
				ctx.fillStyle = radar.ok ? 'rgba(52, 211, 153, 0.16)' : 'rgba(52, 211, 153, 0.24)';
				ctx.fill();
				ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)';
				ctx.lineWidth = 1.1;
				ctx.stroke();
			}
		}
		ctx.restore();
	}

	/** The station itself: reach circle, sweep and the dish pin. */
	function globeDrawRadar(ctx, cx, cy, radius) {
		var km = (radar.setup && radar.setup.rangeKm) || 1500;
		var colour = radar.ok ? '#34d399' : '#f87171';
		var ring = radarRing(radar.lon, radar.lat, km);
		var projected = [];
		for (var i = 0; i < ring.length; i++) projected.push(globeProject(ring[i][0], ring[i][1], radius, cx, cy));

		ctx.save();
		ctx.beginPath();
		var open = false;
		for (var k = 0; k < projected.length; k++) {
			var point = projected[k];
			if (point[2] <= 0) {
				open = false;
				continue;
			}
			if (!open) {
				ctx.moveTo(point[0], point[1]);
				open = true;
			} else ctx.lineTo(point[0], point[1]);
		}
		ctx.fillStyle = radar.ok ? 'rgba(52, 211, 153, 0.10)' : 'rgba(248, 113, 113, 0.10)';
		ctx.fill();
		ctx.strokeStyle = colour;
		ctx.lineWidth = 1.6;
		ctx.setLineDash([6, 5]);
		ctx.stroke();
		ctx.setLineDash([]);

		var at = globeProject(radar.lon, radar.lat, radius, cx, cy);
		if (at[2] > 0) {
			var x = at[0];
			var y = at[1];
			var sweep = ((Date.now() % 2400) / 2400) * Math.PI * 2;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.arc(x, y, 10, sweep, sweep + 0.9);
			ctx.closePath();
			ctx.fillStyle = radar.ok ? 'rgba(52, 211, 153, 0.45)' : 'rgba(248, 113, 113, 0.45)';
			ctx.fill();
			ctx.beginPath();
			ctx.arc(x, y, 10, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(6, 22, 18, 0.86)';
			ctx.fill();
			ctx.strokeStyle = colour;
			ctx.lineWidth = 2;
			ctx.stroke();
			// dish bowl and its carrier mast
			ctx.beginPath();
			ctx.arc(x, y - 1, 5.4, Math.PI * 1.12, Math.PI * 1.88);
			ctx.strokeStyle = colour;
			ctx.lineWidth = 2;
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(x, y + 4);
			ctx.lineTo(x, y + 8);
			ctx.stroke();
		}
		ctx.restore();
		radarPad(at[0], at[1]);
	}

	/** The stations already built, so the map keeps showing they are there. */
	function globeDrawOwnRadars(ctx, cx, cy, radius) {
		var list = (radar.setup && radar.setup.radars) || [];
		if (!list.length) return;
		var deg = Math.PI / 180;
		ctx.save();
		for (var i = 0; i < list.length; i++) {
			var at = globeProject(list[i].lon * deg, list[i].lat * deg, radius, cx, cy);
			if (at[2] <= 0) continue;
			ctx.beginPath();
			ctx.arc(at[0], at[1], 6.5, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(6, 22, 18, 0.8)';
			ctx.fill();
			ctx.strokeStyle = '#34d399';
			ctx.lineWidth = 1.6;
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(at[0], at[1] - 0.5, 3.4, Math.PI * 1.12, Math.PI * 1.88);
			ctx.stroke();
		}
		ctx.restore();
	}

	function radarCardHtml() {
		var setup = radar.setup;
		if (!setup) {
			return '<section class="radar" id="radar-panel"><h2 class="section-head">رادار هشدار زودهنگام</h2><p class="hint">در حال خواندن…</p></section>';
		}
		var owned = setup.radars || [];
		var full = owned.length >= setup.max;
		var batteries = setup.batteries
			.map(function (battery) {
				return (
					'<option value="' + esc(battery.id) + '"' + (battery.id === radar.defenseId ? ' selected' : '') + '>' +
					esc(battery.nameFa) + ' — هر باتری ' + fmt.format(battery.capacity) + ' موشک · ' + money(battery.price) + '</option>'
				);
			})
			.join('');
		var rows = owned
			.map(function (row) {
				return (
					'<div class="row"><span class="row__flag" aria-hidden="true">📡</span><div class="row__main">' +
					'<div class="row__title"><span class="row__name">' + esc(row.countryNameFa) + '</span>' +
					'<span class="chip">' + esc(row.defenseNameFa) + '</span></div>' +
					'<div class="row__meta"><span>برد ' + fmt.format(row.rangeKm) + ' کیلومتر</span></div></div></div>'
				);
			})
			.join('');
		return (
			'<section class="radar" id="radar-panel">' +
			'<h2 class="section-head">رادار هشدار زودهنگام</h2>' +
			'<div class="card card--compact">' +
			'<p class="hint">رادار را روی نقشه، در کشور خودت یا کشور متحدانت می‌گذاری. هر موشکی که به کشور تو شلیک شود و از دایرهٔ بردش بگذرد، رادار خودش باتری پدافند می‌خرد و می‌ایستد: تا ' +
			fmt.format(setup.autoMissiles) +
			' موشک در هر حمله، از موجودی خودت.</p>' +
			'<label class="field"><span>باتری‌ای که رادار خودش بخرد</span><select class="input" id="radar-defense">' +
			batteries +
			'</select></label>' +
			'<div class="card__foot"><span class="muted">' +
			money(setup.price) +
			' · برد ' +
			fmt.format(setup.rangeKm) +
			' کیلومتر · ' +
			fmt.format(owned.length) +
			' از ' +
			fmt.format(setup.max) +
			'</span><button type="button" class="btn btn--primary" data-radar="start"' +
			(full ? ' disabled' : '') +
			'>' +
			(full ? 'سقف رادار پر است' : 'خرید رادار') +
			'</button></div></div>' +
			(owned.length ? '<div class="card"><div class="rows">' + rows + '</div></div>' : '') +
			'</section>'
		);
	}

	function radarBind() {
		var panel = document.getElementById('radar-panel');
		if (!panel || panel.getAttribute('data-bound') === '1') return;
		panel.setAttribute('data-bound', '1');
		panel.addEventListener('click', function (event) {
			var button = event.target && event.target.closest ? event.target.closest('[data-radar]') : null;
			if (!button) return;
			var how = button.getAttribute('data-radar');
			if (how === 'start') radarStart();
			if (how === 'ok') radarConfirm();
			if (how === 'cancel') radarCancel();
		});
		panel.addEventListener('change', function (event) {
			if (event.target && event.target.id === 'radar-defense') radar.defenseId = event.target.value;
		});
	}

	function radarLoad() {
		if (radar.loading) return;
		radar.loading = true;
		api('/radars')
			.then(function (data) {
				radar.loading = false;
				radar.setup = data;
				var list = data.batteries || [];
				var known = list.some(function (battery) {
					return battery.id === radar.defenseId;
				});
				if (!known && list.length) radar.defenseId = list[0].id;
				var panel = document.getElementById('radar-panel');
				if (panel) panel.outerHTML = radarCardHtml();
				radarBind();
				if (radar.on) radarValidate();
			})
			.catch(function (error) {
				radar.loading = false;
				var panel = document.getElementById('radar-panel');
				if (panel) panel.innerHTML = '<h2 class="section-head">رادار هشدار زودهنگام</h2><p class="hint">' + esc(errText(error)) + '</p>';
			});
	}

	function globeFrame(now) {
		var ctx = globe.ctx;
		if (!ctx || !globe.canvas) return;
		if (document.hidden) {
			globe.last = 0;
			globe.raf = window.requestAnimationFrame(globeFrame);
			return;
		}
		var delta = globe.last ? Math.min(64, now - globe.last) : 16;
		globe.last = now;
		// The sphere drifts on its own, and a slow drift reads fine at 30 frames a
		// second; a finger on the map, a pinch or the radar stays at full rate so it
		// tracks directly. delta still covers the skipped time, so the spin keeps
		// its speed.
		var busy = !!(globe.drag || globe.pinch || radar.on);
		if (!busy && globe.lastDraw && now - globe.lastDraw < 30) {
			globe.raf = window.requestAnimationFrame(globeFrame);
			return;
		}
		globe.lastDraw = now;
		if (!(globe.width > 0) || !(globe.height > 0)) {
			globe.raf = window.requestAnimationFrame(globeFrame);
			return;
		}
		// Drift keeps going through a light zoom so a slightly zoomed map does not
		// look frozen, and stops once deep enough that the countries are themselves
		// moving out from under the finger. A focused country never drifts: it is
		// there to be looked at.
		if (!globe.drag && !globe.pinch && !state.globeFocus && globe.zoom < 2.2) globe.yaw += globe.spin * delta;
		if (!layer.loading && (!layer.loadedAt || Date.now() - layer.loadedAt > GLOBE_LAYER_REFRESH_MS)) globeLayerLoad(false);
		// Missiles fly for seconds, so they get their own quick poll; the heavy
		// freight snapshot above can stay slow.
		if (!layer.missilesLoading && (!layer.missilesAt || Date.now() - layer.missilesAt > GLOBE_MISSILE_REFRESH_MS)) globeMissileLoad();

		ctx.clearRect(0, 0, globe.width, globe.height);
		var view = globeView();
		var radius = view.radius;
		var cx = view.cx;
		var cy = view.cy;

		// A single bad frame (a gradient built from a non-finite point, a shape the
		// browser refuses) used to kill requestAnimationFrame for good: the map kept
		// its last picture and stopped answering to anything at all. One failed
		// frame is now just one failed frame.
		try {
			globeDrawSphere(ctx, cx, cy, radius);
			ctx.save();
			ctx.beginPath();
			ctx.arc(cx, cy, radius, 0, Math.PI * 2);
			ctx.clip();
			globeDrawGraticule(ctx, cx, cy, radius);
			globeDrawCountries(ctx, cx, cy, radius);
			if (radar.on) globeDrawRadarZones(ctx, cx, cy, radius);
			globeDrawProvinces(ctx, cx, cy, radius);
			globeDrawTraffic(ctx, cx, cy, radius, serverNow());
			globeDrawShade(ctx, cx, cy, radius);
			globeDrawSites(ctx, cx, cy, radius);
			globeDrawOwnRadars(ctx, cx, cy, radius);
			if (radar.on) globeDrawRadar(ctx, cx, cy, radius);
			ctx.restore();
			globeDrawLabel(ctx, cx, cy, radius);
		} catch (error) {
			try {
				ctx.restore();
			} catch (ignored) {}
			globe.lastError = error;
		}

		globe.raf = window.requestAnimationFrame(globeFrame);
	}

	function globeNearbyHit(px, py) {
		var hit = globeHitTest(px, py);
		if (hit) return hit;
		var centers = globeCentroids();
		if (!centers) return null;
		var view = globeView();
		var radius = view.radius;
		var cx = view.cx;
		var cy = view.cy;
		var best = null;
		var bestGap = 24 * 24;
		Object.keys(centers).forEach(function (id) {
			var point = globeProject(centers[id][0], centers[id][1], radius, cx, cy);
			if (point[2] <= 0) return;
			var dx = point[0] - px;
			var dy = point[1] - py;
			var gap = dx * dx + dy * dy;
			if (gap < bestGap) {
				bestGap = gap;
				best = id;
			}
		});
		return best;
	}

	// ---------------------------------------------------------- action wheel
	// A tap on a country puts its verbs around the finger instead of jumping
	// straight into the strike sheet: arrows, shield, coin, handshake, barrel and
	// target, one icon each. The ring is plain DOM over the canvas, so it costs
	// nothing to draw and never fights with the globe's frame budget.

	var WHEEL_ICON = {
		attack: '<path d="M5 19 19 5M14 5h5v5M8 12l2 2"/>',
		ground:
			'<path d="M12 3l8 3v6c0 5-3.6 8-8 9-4.4-1-8-4-8-9V6z"/><path d="M12 9v6M9.5 12.5 12 15l2.5-2.5"/>',
		tribute: '<circle cx="12" cy="12" r="8"/><path d="M9 9.5h6M9 14.5h6M12 7v10"/>',
		treaty: '<path d="M3 11l4-4 4 4-2 2-2-2M21 11l-4-4-4 4 5 5 3-3"/><path d="M9 13l3 3 3-3"/>',
		trade: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
		focus: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
		close: '<path d="M7 7l10 10M17 7 7 17"/>',
	};

	var WHEEL_VERB = [
		{ id: 'attack', label: 'حمله موشکی', tone: 'is-strike' },
		{ id: 'ground', label: 'حمله زمینی', tone: 'is-strike' },
		{ id: 'tribute', label: 'باج‌خواهی', tone: 'is-gold' },
		{ id: 'treaty', label: 'پیمان و اتحاد', tone: 'is-ok' },
		{ id: 'trade', label: 'بورس نفت', tone: 'is-gold' },
		{ id: 'focus', label: 'فوکوس روی کشور', tone: 'is-calm' },
	];

	/** Which verbs a tapped country offers: never a strike or a pact against yourself. */
	function globeWheelActions(country, me) {
		var out = [];
		var owner = country && country.ownerId ? country.ownerId : null;
		var mine = !!(owner && me && owner === me.id);
		var warm = !!(owner && me && owner !== me.id);
		WHEEL_VERB.forEach(function (verb) {
			if (verb.id === 'focus') return out.push(verb);
			if (verb.id === 'trade') return out.push(verb);
			if (mine) return;
			if (verb.id === 'tribute' || verb.id === 'treaty') {
				if (warm) out.push(verb);
				return;
			}
			if (verb.id === 'attack' || verb.id === 'ground') {
				if (warm) out.push(verb);
			}
		});
		return out;
	}

	/** Slots are laid out clockwise from the top, evenly, so the ring stays calm. */
	function globeWheelAngle(index, count) {
		return -90 + (index * 360) / Math.max(1, count);
	}

	function globeWheelClose() {
		globe.wheel = null;
		var ring = document.getElementById('globe-wheel');
		if (ring) {
			ring.hidden = true;
			ring.innerHTML = '';
		}
	}

	function globeWheelClick(event) {
		var node = event.target && event.target.closest ? event.target.closest('[data-wheel]') : null;
		if (!node) return;
		var verb = node.getAttribute('data-wheel');
		var wheel = globe.wheel;
		globeWheelClose();
		if (wheel) globeWheelRun(verb, wheel);
	}

	function globeWheelOpen(countryId, px, py) {
		var ring = document.getElementById('globe-wheel');
		var card = document.getElementById('globe-card');
		if (!ring || !card || !globe.canvas) return;
		var country = globeCountryById(countryId) || { id: countryId, nameFa: '' };
		var actions = globeWheelActions(country, state.me).concat([
			{ id: 'close', label: 'بستن', tone: 'is-ghost' },
		]);
		var canvasBox = globe.canvas.getBoundingClientRect();
		var cardBox = card.getBoundingClientRect();
		var span = 2 * 66 + 44;
		var left = Math.max(span / 2 - 6, Math.min(cardBox.width - span / 2 + 6, canvasBox.left - cardBox.left + px));
		var top = Math.max(span / 2 - 6, Math.min(canvasBox.height - span / 2 + 6, canvasBox.top - cardBox.top + py));
		ring.style.left = Math.round(left) + 'px';
		ring.style.top = Math.round(top) + 'px';
		var name = country.nameFa || country.name || '';
		ring.innerHTML =
			'<span class="globe__wheelcore" aria-hidden="true">' + esc(name.length > 9 ? name.slice(0, 9) + '…' : name) + '</span>' +
			actions
				.map(function (verb, index) {
					var angle = (globeWheelAngle(index, actions.length) * Math.PI) / 180;
					var x = Math.cos(angle) * 66;
					var y = Math.sin(angle) * 66;
					return (
						'<button type="button" class="globe__wheelbtn ' +
						verb.tone +
						'" data-wheel="' +
						esc(verb.id) +
						'" style="--wx:' +
						Math.round(x) +
						'px;--wy:' +
						Math.round(y) +
						'px" aria-label="' +
						esc(verb.label) +
						'" title="' +
						esc(verb.label) +
						'"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
						WHEEL_ICON[verb.id] +
						'</svg></button>'
					);
				})
				.join('');
		ring.hidden = false;
		globe.wheel = { id: country.id, ownerId: country.ownerId || null, px: px, py: py };
	}

	/** Sends the player to the panel that owns this verb, with the country picked there. */
	function globeWheelJump(tab, pick) {
		if (pick && pick.govTab) state.govTab = pick.govTab;
		if (pick && pick.tradeSel) state.tradeSel = pick.tradeSel;
		if (pick && pick.tradeSide) state.tradeSide = pick.tradeSide;
		state.wheelPick = pick ? Object.assign({ at: Date.now() }, pick) : null;
		if (typeof selectTab === 'function') selectTab(tab);
		if (typeof loadTab === 'function') loadTab(tab, false);
		if (typeof renderTab === 'function') renderTab(tab);
	}

	function globeWheelRun(verb, wheel) {
		var country = globeCountryById(wheel.id) || { id: wheel.id, ownerId: wheel.ownerId };
		if (verb === 'attack') return openAttack(country.id);
		if (verb === 'focus') return globeFocusCountry(country.id);
		if (verb === 'ground') return globeWheelJump('war', { select: '#invade-country', value: country.id });
		if (verb === 'tribute') return globeWheelJump('state', { govTab: 'demands', select: '#demand-target', value: country.ownerId });
		if (verb === 'treaty') return globeWheelJump('state', { govTab: 'parliament', select: '#treaty-target', value: country.id });
		if (verb === 'trade') return globeWheelJump('industry', { tradeSel: 'oil', tradeSide: 'sell' });
	}

	function globeTap(px, py) {
		if (radar.on) {
			radarPlaceAt(px, py);
			return;
		}
		var site = globeNearbySite(px, py);
		if (site) {
			openSite(state.globeFocus.countryId, site);
			return;
		}
		var id = globeNearbyHit(px, py);
		if (!id) {
			globeWheelClose();
			var view = globeView();
			var radius = view.radius;
			var nx = px - view.cx;
			var ny = py - view.cy;
			if (nx * nx + ny * ny < radius * radius) toast('اینجا اقیانوس است؛ روی خشکی‌ها بزن.', 'error');
			return;
		}
		globe.hover = id;
		// A tap rings the country with its verbs: strike, invade, tribute, pact,
		// oil and focus. The hit carries the base outline's id, so a room world
		// asks for its own copy of that country.
		var country = globeCountryById(id);
		globeWheelOpen(country ? country.id : id, px, py);
	}

	function globePointerDown(event) {
		if (event.button && event.button !== 0) return;
		if (!globe.canvas) return;
		// Every finger is captured, not just the first: a finger that slides off the
		// canvas still reports its lift, so no stale pointer can pin the map.
		if (globe.canvas.setPointerCapture) {
			try {
				globe.canvas.setPointerCapture(event.pointerId);
			} catch (error) {}
		}
		globe.box = globe.canvas.getBoundingClientRect();
		var point = [event.clientX - globe.box.left, event.clientY - globe.box.top];
		// A third finger means at least one earlier lift was lost (the browser
		// dropped it, or the page was hidden mid-gesture). Left in place that ghost
		// pointer keeps the pinch alive for ever, which is what froze the map.
		if (Object.keys(globe.pointers).length > 2) globe.pointers = {};
		globe.pointers[event.pointerId] = point;
		var ids = Object.keys(globe.pointers);
		if (ids.length >= 2) {
			globe.drag = null;
			globe.gesture = true;
			globe.pinch = globePinchStart(ids);
			return;
		}
		var touch = event.pointerType === 'touch' || event.pointerType === 'pen';
		globe.drag = {
			x: event.clientX,
			y: event.clientY,
			yaw: globe.yaw,
			pitch: globe.pitch,
			moved: 0,
			at: Date.now(),
			slop: touch ? 16 : 8
		};
	}

	function globePinchStart(ids) {
		var a = globe.pointers[ids[0]];
		var b = globe.pointers[ids[1]];
		return {
			ids: [ids[0], ids[1]],
			d0: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
			z0: globe.zoom,
			panX: globe.panX,
			panY: globe.panY,
			mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
		};
	}

	function globePointerMove(event) {
		if (!globe.canvas) return;
		globe.box = globe.canvas.getBoundingClientRect();
		var px = event.clientX - globe.box.left;
		var py = event.clientY - globe.box.top;
		// A finger that is moving is a finger that is down, even if its pointerdown
		// never reached us (the browser dropped the event, the page was hidden, the
		// gesture was handed over). Without this the map stayed deaf: the stored
		// finger was gone, so no move was ever accepted again.
		if (!globe.pointers[event.pointerId]) {
			if (Object.keys(globe.pointers).length > 2) globe.pointers = {};
			globe.pointers[event.pointerId] = [px, py];
			var fresh = Object.keys(globe.pointers);
			globe.pinch = fresh.length >= 2 ? globePinchStart(fresh) : null;
			globe.drag = {
				x: event.clientX,
				y: event.clientY,
				yaw: globe.yaw,
				pitch: globe.pitch,
				moved: 0,
				at: Date.now(),
				slop: event.pointerType === 'mouse' ? 8 : 16
			};
			return;
		}
		globe.pointers[event.pointerId] = [px, py];
		if (globe.pinch) {
			var a = globe.pointers[globe.pinch.ids[0]];
			var b = globe.pointers[globe.pinch.ids[1]];
			if (!a || !b) {
				// One of the two fingers vanished mid-pinch. Rather than going dead until
				// every finger lifts, hand the map back to a plain drag.
				globe.pinch = null;
				globe.drag = {
					x: event.clientX,
					y: event.clientY,
					yaw: globe.yaw,
					pitch: globe.pitch,
					moved: 0,
					at: Date.now(),
					slop: 16
				};
				return;
			}
			var distance = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
			var mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
			// Fingers that land almost on top of each other make the ratio explode, so
			// the pinch only takes over once they are far enough apart, and it starts
			// counting from there.
			if (!globe.pinch.armed) {
				if (distance < 18) return;
				globe.pinch = globePinchStart(globe.pinch.ids);
				globe.pinch.armed = true;
				return;
			}
			var next = Math.max(1, Math.min(globe.zoomMax, (globe.pinch.z0 * distance) / globe.pinch.d0));
			// Zoom around the point between the fingers, the way a map should: the
			// spot under them stays under them instead of flying off the screen.
			var view = globeView();
			var nx = (mid[0] - view.cx) / view.radius;
			var ny = (mid[1] - view.cy) / view.radius;
			globe.zoom = next;
			var after = globeView();
			globe.panX += mid[0] - (after.cx + nx * after.radius);
			globe.panY += mid[1] - (after.cy + ny * after.radius);
			globeClampView();
			return;
		}
		if (globe.drag) {
			var dx = event.clientX - globe.drag.x;
			var dy = event.clientY - globe.drag.y;
			globe.drag.moved = Math.max(globe.drag.moved, Math.abs(dx) + Math.abs(dy));
			if (radar.on) {
				// Placing a dish, the drag is the dish: it follows the pointer across
				// the map instead of spinning the globe under it.
				if (globe.drag.moved < 2) return;
				globe.canvas.style.cursor = 'grabbing';
				radarPlaceAt(px, py);
				return;
			}
			if (globe.drag.moved < globe.drag.slop) return;
			globeWheelClose();
			var slack = globe.drag.slop;
			globe.yaw = globe.drag.yaw + (dx - (dx > 0 ? slack : -slack)) * 0.007;
			globe.pitch = Math.max(-1.1, Math.min(1.1, globe.drag.pitch + (dy - (dy > 0 ? slack : -slack)) * 0.006));
			globe.canvas.style.cursor = 'grabbing';
			return;
		}
		var hit = globeHitTest(px, py);
		globe.hover = hit;
		globe.canvas.style.cursor = hit ? 'pointer' : 'grab';
	}

	function globePointerUp(event) {
		var known = Object.prototype.hasOwnProperty.call(globe.pointers, event.pointerId);
		var drag = globe.drag;
		var wasDrag = !!(drag && drag.moved > drag.slop);
		// A finger that was part of a pinch never counts as a tap, even the last one
		// to leave: on a phone that tap used to open a sheet and freeze the map.
		var wasPinch = !!(globe.pinch || globe.gesture);
		globe.drag = null;
		delete globe.pointers[event.pointerId];
		var left = Object.keys(globe.pointers).length;
		if (left < 2) globe.pinch = null;
		if (!globe.canvas) return;
		globe.canvas.style.cursor = 'grab';
		if (!known) return;
		if (wasPinch) {
			// Keep following the finger that is still down instead of going dead.
			if (left === 1) {
				var rest = globe.pointers[Object.keys(globe.pointers)[0]];
				var box = globe.canvas.getBoundingClientRect();
				globe.drag = {
					x: rest[0] + box.left,
					y: rest[1] + box.top,
					yaw: globe.yaw,
					pitch: globe.pitch,
					moved: 0,
					at: Date.now(),
					slop: 16
				};
			} else {
				globe.gesture = false;
			}
			return;
		}
		if (wasDrag) return;
		// A finger held down is a press, not a tap. On a phone a steadying thumb or a
		// slow gesture used to open a country sheet and drop its dark backdrop over
		// the map, which read as the map locking up.
		if (drag && drag.at && Date.now() - drag.at > 520) return;
		globe.box = globe.canvas.getBoundingClientRect();
		var px = event.clientX - globe.box.left;
		var py = event.clientY - globe.box.top;
		var now = Date.now();
		if (now - globe.lastTapAt < 320 && globe.zoom < 12) {
			globe.lastTapAt = 0;
			globeZoomAt(Math.min(globe.zoomMax, globe.zoom * 2.6), px, py);
			return;
		}
		globe.lastTapAt = now;
		globeTap(px, py);
	}

	function globePointerCancel(event) {
		globe.drag = null;
		globe.pinch = null;
		if (event && event.pointerId !== undefined) delete globe.pointers[event.pointerId];
		if (!Object.keys(globe.pointers).length) globe.gesture = false;
		if (globe.canvas) globe.canvas.style.cursor = 'grab';
	}

	function globeFillLegend() {
		var list = state.countries || [];
		var taken = 0;
		var mine = 0;
		var owners = [];
		for (var i = 0; i < list.length; i++) {
			if (!list[i].ownerId) continue;
			taken++;
			if (state.me && list[i].ownerId === state.me.id) {
				mine++;
				continue;
			}
			var name = list[i].ownerName || 'بازیکن';
			var known = false;
			for (var k = 0; k < owners.length; k++) if (owners[k].name === name) known = true;
			if (!known) owners.push({ name: name, color: globeRivalColor(list[i].ownerId) });
		}
		var active = document.getElementById('globe-active');
		if (active) active.textContent = fmt.format(taken);
		var free = document.getElementById('globe-free');
		if (free) free.textContent = fmt.format(list.length - taken);

		var legend = document.getElementById('globe-legend');
		if (!legend) return;
		var html = '<span class="globe__key"><i style="background:' + GLOBE_MINE + '"></i>مال تو · ' + fmt.format(mine) + '</span>';
		for (var j = 0; j < owners.length && j < 4; j++) {
			html += '<span class="globe__key"><i style="background:' + owners[j].color + '"></i>' + esc(owners[j].name) + '</span>';
		}
		if (owners.length > 4) html += '<span class="globe__key">و ' + fmt.format(owners.length - 4) + ' رقیب دیگر</span>';
		html += '<span class="globe__key"><i style="background:' + GLOBE_FREE + '"></i>آزاد · ' + fmt.format(list.length - taken) + '</span>';
		legend.innerHTML = html;
	}

	function globeFocusOwn() {
		var rings = globeRings();
		var centers = globeCentroids();
		if (!rings || !centers) return null;
		var list = state.countries || [];
		var mineId = null;
		for (var i = 0; i < list.length; i++) {
			if (state.me && list[i].ownerId === state.me.id) {
				mineId = list[i].id;
				break;
			}
		}
		if (!mineId) return null;
		var anchor = globeCentroidOf(mineId);
		if (!anchor) return null;
		globe.yaw = -anchor[0];
		globe.pitch = Math.max(-1, Math.min(1, anchor[1]));
		return mineId;
	}

	function globeDestroy() {
		if (globe.raf) window.cancelAnimationFrame(globe.raf);
		globe.raf = 0;
		globe.canvas = null;
		globe.ctx = null;
		globe.hover = null;
		globe.drag = null;
		globe.palette = null;
	}

	function globeMount() {
		globeDestroy();
		globe.wheel = null;
		var canvas = document.getElementById('globe-canvas');
		if (!canvas) return;
		globe.canvas = canvas;
		globe.ctx = canvas.getContext('2d');
		globeFillLegend();
		globeLayerChrome();
		globeLayerLoad(true);
		globeFocusBar();
		var radarPanel = document.getElementById('radar-panel');
		if (radarPanel && radar.setup) radarPanel.outerHTML = radarCardHtml();
		radarBind();
		radarLoad();

		var traffic = document.getElementById('globe-card');
		if (traffic) {
			traffic.addEventListener('click', function (event) {
				var target = event.target;
				var chip = target && target.closest ? target.closest('[data-globe-layer]') : null;
				if (chip) {
					var key = chip.getAttribute('data-globe-layer');
					layer.filters[key] = !layer.filters[key];
					chip.classList.toggle('is-on', layer.filters[key]);
					chip.setAttribute('aria-pressed', layer.filters[key] ? 'true' : 'false');
					return;
				}
				var zoomBtn = target && target.closest ? target.closest('[data-globe-zoom]') : null;
				if (zoomBtn) {
					var how = zoomBtn.getAttribute('data-globe-zoom');
					var view = globeView();
					if (how === 'reset') {
						globe.zoom = 1;
						globe.panX = 0;
						globe.panY = 0;
					} else globeZoomAt(how === 'in' ? globe.zoom * 1.9 : globe.zoom / 1.9, view.cx, view.cy);
					return;
				}
				var buy = target && target.closest ? target.closest('[data-globe-buy]') : null;
				if (buy) {
					var kind = buy.getAttribute('data-globe-buy') || 'logistics';
					buy.disabled = true;
					var call = kind === 'radar' ? api('/logistics/radar-satellite', { method: 'POST', body: {} }) : api('/logistics/satellite', { method: 'POST', body: { kind: kind } });
					call.then(function () {
							toast(kind === 'radar' ? 'لکروس در مدار است؛ حالا انبارهای موشکی کشورها را می‌بینی.' : kind === 'recon' ? 'KH-11 KENNEN در مدار است؛ حالا موشک‌های کل جهان را می‌بینی.' : 'ماهواره در مدار است؛ حالا ترافیک کل جهان را می‌بینی.');
							globeLayerLoad(true);
							if (state.globeFocus) globeFocusCountry(state.globeFocus.countryId, true);
						})
						.catch(function (error) {
							buy.disabled = false;
							toast(errText(error), 'error');
						});
					return;
				}
				var nudge = target && target.closest ? target.closest('[data-radar-move]') : null;
				if (nudge) {
					radarNudge(nudge.getAttribute('data-radar-move'));
					return;
				}
				var swing = target && target.closest ? target.closest('[data-radar]') : null;
				if (swing) {
					var action = swing.getAttribute('data-radar');
					if (action === 'ok') radarConfirm();
					if (action === 'cancel') radarCancel();
					if (action === 'start') radarStart();
					return;
				}
			});
		}
		var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		globe.spin = reduceMotion ? 0 : 0.00006;

		globeLoad().then(function () {
			if (!globe.canvas) return;
			globeResize();
			var onResize = function () {
				if (globe.canvas) globeResize();
			};
			if (window.ResizeObserver) new ResizeObserver(onResize).observe(canvas);
			else window.addEventListener('resize', onResize);

			canvas.addEventListener('pointerdown', globePointerDown);
			canvas.addEventListener('pointermove', globePointerMove);
			canvas.addEventListener('pointerup', globePointerUp);
			canvas.addEventListener('pointercancel', globePointerCancel);
			var wheelRing = document.getElementById('globe-wheel');
			if (wheelRing) wheelRing.addEventListener('click', globeWheelClick);
			canvas.addEventListener('pointerleave', function () {
				globe.hover = null;
			});
			canvas.addEventListener(
				'wheel',
				function (event) {
					if (!globe.canvas) return;
					event.preventDefault();
					globe.box = globe.canvas.getBoundingClientRect();
					var factor = event.deltaY < 0 ? 1.22 : 1 / 1.22;
					globeZoomAt(globe.zoom * factor, event.clientX - globe.box.left, event.clientY - globe.box.top);
				},
				{ passive: false },
			);

			var hint = document.getElementById('globe-hint');
			if (hint) hint.hidden = false;
			globeFocusOwn();
			globe.last = 0;
			globeFrame(performance.now());
		});
	}
`;
