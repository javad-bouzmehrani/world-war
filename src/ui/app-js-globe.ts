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
		box: null
	};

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
		for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
		return null;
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

	function globeLoad() {
		if (GLOBE_DATA || globe.loading) return Promise.resolve();
		globe.loading = true;
		return api('/globe')
			.then(function (data) {
				GLOBE_DATA = (data && data.countries) || {};
				globe.loading = false;
			})
			.catch(function () {
				globe.loading = false;
				globe.failed = true;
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
		var radius = Math.min(globe.width, globe.height) * 0.45;
		var target = globeUnproject(px, py, radius, globe.width / 2, globe.height / 2);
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
				var visible = false;
				ctx.beginPath();
				for (var i = 0; i < n; i++) {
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
		var shade = ctx.createRadialGradient(cx - radius * 0.38, cy - radius * 0.42, radius * 0.05, cx, cy, radius);
		shade.addColorStop(0, 'rgba(186, 220, 255, 0.16)');
		shade.addColorStop(0.45, 'rgba(8, 16, 26, 0)');
		shade.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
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

	/* ---------- traffic layer: provinces, convoys, routes, fighters ---------- */

	var GLOBE_MODE_COLOR = { sea: '#38bdf8', land: '#fbbf24', air: '#c084fc' };
	var GLOBE_MODE_NAME = { sea: 'کشتی', land: 'زمینی', air: 'هوایی' };
	var GLOBE_FIGHTER = '#ff6b6b';
	var GLOBE_PROVINCE = '#a9bccd';
	var GLOBE_PROVINCE_MINE = '#ffd0aa';
	var GLOBE_OCCUPIED = '#ef4444';
	var GLOBE_LAYER_REFRESH_MS = 20000;

	var layer = {
		data: null,
		loadedAt: 0,
		loading: false,
		spots: null,
		filters: { provinces: true, routes: true, sea: true, land: true, air: true, fighters: true }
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

	function globeLayerChrome() {
		var sat = document.getElementById('globe-sat');
		var data = layer.data;
		if (sat) {
			if (!data) {
				sat.innerHTML = '<span class="globe__satnote">لایهٔ ترافیک در حال بارگذاری…</span>';
			} else if (data.satellite && data.satellite.owned) {
				sat.innerHTML =
					'<span class="globe__satnote is-live">ماهواره در مدار · ' +
					fmt.format((data.shipments || []).length) +
					' محموله · ' +
					fmt.format((data.fighters || []).length) +
					' جنگنده</span>';
			} else {
				sat.innerHTML =
					'<span class="globe__satnote">بدون ماهواره فقط محموله‌های خودت را می‌بینی.</span>' +
					'<button type="button" class="globe__buy" data-globe-buy="satellite">خرید ماهواره · ' +
					money(data.satellite.price) +
					'</button>';
			}
		}
		globeShipForm();
	}

	/** The little dispatch desk under the globe: pick cargo, port and transport. */
	function globeShipForm() {
		var host = document.getElementById('globe-ship');
		if (!host) return;
		var data = layer.data;
		if (!data || !data.commodities || !data.commodities.length) return;
		if (host.getAttribute('data-built') === '1') return;
		var countries = (data.countries || []).filter(function (country) {
			return !country.mine;
		});
		if (!countries.length) return;
		var mine = (data.countries || []).filter(function (country) {
			return country.mine;
		})[0];
		var canSail = !mine || mine.seaAccess;
		var defaultTo = '';
		for (var i = 0; i < countries.length; i++) {
			if (countries[i].seaAccess) {
				defaultTo = countries[i].id;
				break;
			}
		}
		if (!canSail && countries.length) defaultTo = countries[0].id;
		var commodityOptions = data.commodities
			.map(function (item) {
				return '<option value="' + esc(item.id) + '">' + esc(item.nameFa) + ' · ' + money(item.price) + '</option>';
			})
			.join('');
		var countryOptions = countries
			.map(function (country) {
				var chosen = country.id === defaultTo ? ' selected' : '';
				var shore = country.seaAccess ? '' : ' · بی‌دریا';
				return (
					'<option value="' + esc(country.id) + '"' + chosen + '>' +
					esc(country.flag || '🏳️') + ' ' + esc(country.nameFa) + shore +
					'</option>'
				);
			})
			.join('');
		var modeOptions = (data.modes || [])
			.map(function (mode) {
				var chosen = !canSail && mode.id === 'sea' ? '' : mode.id === (canSail ? 'sea' : 'land') ? ' selected' : '';
				return (
					'<option value="' + esc(mode.id) + '"' + chosen + '>' + esc(mode.nameFa) +
					' · ' + fmt.format(mode.capacity) + ' واحد</option>'
				);
			})
			.join('');
		host.innerHTML =
			'<h4 class="globe__shiptitle">ارسال محموله</h4>' +
			'<div class="globe__shipgrid">' +
			'<div class="field"><label for="ship-commodity">کالا</label><select id="ship-commodity">' + commodityOptions + '</select></div>' +
			'<div class="field"><label for="ship-qty">مقدار</label><input id="ship-qty" type="number" min="1" value="40" inputmode="numeric"></div>' +
			'<div class="field"><label for="ship-to">کشور مقصد</label><select id="ship-to">' + countryOptions + '</select></div>' +
			'<div class="field"><label for="ship-mode">وسیله</label><select id="ship-mode">' + modeOptions + '</select></div>' +
			'</div>' +
			'<button type="button" class="btn btn--ghost globe__send" data-globe-send="1">فرستادن محموله</button>' +
			'<p class="globe__shipnote">کشتی ارزان و پرحجم اما کند است، زمینی سریع‌تر و کم‌حجم‌تر و بدون نیاز به دریا، هوایی سریع و گران. پول فقط وقتی می‌رسد که محموله برسد.</p>';
		host.setAttribute('data-built', '1');
	}

	function globeSendShipment(button) {
		var commodity = document.getElementById('ship-commodity');
		var quantity = document.getElementById('ship-qty');
		var target = document.getElementById('ship-to');
		var mode = document.getElementById('ship-mode');
		if (!commodity || !quantity || !target || !mode) return;
		button.disabled = true;
		api('/logistics/shipments', {
			method: 'POST',
			body: {
				commodityId: commodity.value,
				quantity: Number(quantity.value),
				toCountryId: target.value,
				mode: mode.value
			}
		})
			.then(function (result) {
				var minutes = Math.max(1, Math.round((result.shipment.arriveAt - result.shipment.departAt) / 60));
				toast('محموله راه افتاد؛ حدود ' + fmt.format(minutes) + ' دقیقه تا رسیدن.');
				if (state.me) {
					state.me.money = result.money;
					paintMoney();
				}
				globeLayerLoad(true);
			})
			.catch(function (error) {
				toast(errText(error), 'error');
			})
			.then(function () {
				button.disabled = false;
			});
	}

	function globeAnchorOf(id) {
		var centers = globeCentroids();
		if (!centers || !centers[id]) return null;
		return centers[id];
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
	 * Provinces are not in the outline data, so each one is dropped inside its
	 * own country's polygon by a seeded spiral that always lands on the same
	 * spot: the map stays stable between reloads.
	 */
	function globeProvinceSpots() {
		if (layer.spots) return layer.spots;
		var rings = globeRings();
		var centers = globeCentroids();
		if (!rings || !centers || !layer.data || !layer.data.provinces) return null;
		var spots = {};
		Object.keys(layer.data.provinces).forEach(function (id) {
			var polys = rings[id];
			var anchor = centers[id];
			var list = layer.data.provinces[id] || [];
			if (!polys || !anchor || !list.length) return;
			var placed = [];
			for (var i = 0; i < list.length; i++) {
				var seed = 17;
				var key = String(list[i].id || '');
				for (var s = 0; s < key.length; s++) seed = (seed * 37 + key.charCodeAt(s)) % 65521;
				var found = null;
				for (var attempt = 0; attempt < 28; attempt++) {
					var angle = (seed % 628) / 100 + attempt * 2.39996;
					var step = 0.0045 + attempt * 0.0018;
					var lon = anchor[0] + step * Math.cos(angle) * 1.7;
					var lat = anchor[1] + step * Math.sin(angle);
					if (globeInsideRings(polys, lon, lat)) {
						found = [lon, lat];
						break;
					}
				}
				placed.push({ province: list[i], at: found || anchor });
			}
			spots[id] = placed;
		});
		layer.spots = spots;
		return spots;
	}

	function globeDrawProvinces(ctx, cx, cy, radius) {
		if (!layer.filters.provinces) return;
		var spots = globeProvinceSpots();
		if (!spots) return;
		Object.keys(spots).forEach(function (id) {
			var country = globeCountryById(id);
			var mine = state.me && country && country.ownerId === state.me.id;
			var list = spots[id];
			for (var i = 0; i < list.length; i++) {
				var point = globeProject(list[i].at[0], list[i].at[1], radius, cx, cy);
				if (point[2] <= 0.05) continue;
				var occupied = list[i].province.occupiedBy;
				var size = list[i].province.capital ? 3.2 : 2.1;
				ctx.beginPath();
				ctx.arc(point[0], point[1], size, 0, Math.PI * 2);
				ctx.fillStyle = occupied ? GLOBE_OCCUPIED : mine ? GLOBE_PROVINCE_MINE : GLOBE_PROVINCE;
				ctx.globalAlpha = occupied ? 1 : mine ? 0.85 : 0.62;
				ctx.fill();
				ctx.globalAlpha = 1;
				if (occupied) {
					ctx.beginPath();
					ctx.arc(point[0], point[1], size + 2.4, 0, Math.PI * 2);
					ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
					ctx.lineWidth = 1;
					ctx.stroke();
				}
			}
		});
	}

	/** Small three-quarter-view sprites so a convoy reads as an object, not a dot. */
	function globeSprite(ctx, kind, x, y, heading, scale) {
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(heading);
		ctx.scale(scale, scale);
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		if (kind === 'sea') {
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
		} else {
			ctx.beginPath();
			ctx.moveTo(5.6, 0);
			ctx.lineTo(-2.2, 1.6);
			ctx.lineTo(-1.2, 4.2);
			ctx.lineTo(-2.6, 4.2);
			ctx.lineTo(-4, 1.4);
			ctx.lineTo(-4, -1.4);
			ctx.lineTo(-2.6, -4.2);
			ctx.lineTo(-1.2, -4.2);
			ctx.lineTo(-2.2, -1.6);
			ctx.closePath();
			ctx.fillStyle = '#3b0b0b';
			ctx.fill();
			ctx.strokeStyle = GLOBE_FIGHTER;
			ctx.lineWidth = 0.7;
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(-4.2, 0);
			ctx.lineTo(-7.6, 0);
			ctx.strokeStyle = 'rgba(255, 138, 61, 0.7)';
			ctx.lineWidth = 1.1;
			ctx.stroke();
		}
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
			var arc = globeArcPoints(from, to, 44);
			var span = ship.arriveAt - ship.departAt;
			var t = span > 0 ? (nowSec - ship.departAt) / span : 1;
			t = Math.max(0, Math.min(1, t));
			var color = GLOBE_MODE_COLOR[ship.mode] || GLOBE_PROVINCE;
			if (layer.filters.routes) {
				globePathArc(ctx, arc, 1, radius, cx, cy, 1.1, color, [3, 4], 0.3);
				globePathArc(ctx, arc, t, radius, cx, cy, 1.9, color, [], 0.9);
			}
			var point = globeArcXY(arc, t, radius, cx, cy);
			if (!point) continue;
			var ahead = globeArcXY(arc, Math.min(1, t + 0.05), radius, cx, cy);
			var heading = ahead ? Math.atan2(ahead[1] - point[1], ahead[0] - point[0]) : 0;
			globeSprite(ctx, ship.mode, point[0], point[1], heading, radius / 170);
		}
	}

	function globeFighters(ctx, cx, cy, radius, nowSec) {
		if (!layer.filters.fighters) return;
		var list = (layer.data && layer.data.fighters) || [];
		for (var i = 0; i < list.length; i++) {
			var flight = list[i];
			var from = globeAnchorOf(flight.from);
			var to = globeAnchorOf(flight.to);
			if (!from || !to) continue;
			var arc = globeArcPoints(from, to, 36);
			var cycle = Math.max(20, flight.durationSeconds || 60);
			var phase = ((nowSec - flight.launchedAt) / cycle) % 2;
			if (phase < 0) phase += 2;
			// There and back again, so the pair keeps flying over the front.
			var t = phase <= 1 ? phase : 2 - phase;
			var point = globeArcXY(arc, t, radius, cx, cy);
			if (!point) continue;
			var next = globeArcXY(arc, Math.min(1, t + 0.06), radius, cx, cy);
			var back = globeArcXY(arc, Math.max(0, t - 0.06), radius, cx, cy);
			var heading = 0;
			var forward = phase <= 1 ? next : back;
			if (forward) heading = Math.atan2(forward[1] - point[1], forward[0] - point[0]);
			else if (phase > 1) heading = Math.PI;
			globeSprite(ctx, 'fighter', point[0], point[1], heading, (radius / 170) * 1.05);
		}
	}

	function globeDrawTraffic(ctx, cx, cy, radius, nowSec) {
		if (!layer.data) return;
		globeConvoys(ctx, cx, cy, radius, nowSec);
		globeFighters(ctx, cx, cy, radius, nowSec);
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
		if (!globe.drag) globe.yaw += globe.spin * delta;
		if (!layer.loading && (!layer.loadedAt || Date.now() - layer.loadedAt > GLOBE_LAYER_REFRESH_MS)) globeLayerLoad(false);

		ctx.clearRect(0, 0, globe.width, globe.height);
		var radius = Math.min(globe.width, globe.height) * 0.45;
		var cx = globe.width / 2;
		var cy = globe.height / 2;

		globeDrawSphere(ctx, cx, cy, radius);
		ctx.save();
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.clip();
		globeDrawGraticule(ctx, cx, cy, radius);
		globeDrawCountries(ctx, cx, cy, radius);
		globeDrawProvinces(ctx, cx, cy, radius);
		globeDrawTraffic(ctx, cx, cy, radius, Date.now() / 1000);
		globeDrawShade(ctx, cx, cy, radius);
		ctx.restore();
		globeDrawLabel(ctx, cx, cy, radius);

		globe.raf = window.requestAnimationFrame(globeFrame);
	}

	function globeNearbyHit(px, py) {
		var hit = globeHitTest(px, py);
		if (hit) return hit;
		var centers = globeCentroids();
		if (!centers) return null;
		var radius = Math.min(globe.width, globe.height) * 0.45;
		var cx = globe.width / 2;
		var cy = globe.height / 2;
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

	function globeTap(px, py) {
		var id = globeNearbyHit(px, py);
		if (!id) {
			var radius = Math.min(globe.width, globe.height) * 0.45;
			var nx = px - globe.width / 2;
			var ny = py - globe.height / 2;
			if (nx * nx + ny * ny < radius * radius) toast('اینجا اقیانوس است؛ روی خشکی‌ها بزن.', 'error');
			return;
		}
		globe.hover = id;
		var country = globeCountryById(id);
		if (country && state.me && country.ownerId === state.me.id) {
			toast(globeLabel(country) + ' — همین حالا در اختیار توست.');
			return;
		}
		openAttack(id);
	}

	function globePointerDown(event) {
		if (event.button && event.button !== 0) return;
		var touch = event.pointerType === 'touch' || event.pointerType === 'pen';
		globe.drag = {
			x: event.clientX,
			y: event.clientY,
			yaw: globe.yaw,
			pitch: globe.pitch,
			moved: 0,
			slop: touch ? 14 : 8
		};
		if (globe.canvas.setPointerCapture) {
			try {
				globe.canvas.setPointerCapture(event.pointerId);
			} catch (error) {}
		}
	}

	function globePointerMove(event) {
		if (!globe.canvas) return;
		globe.box = globe.canvas.getBoundingClientRect();
		var px = event.clientX - globe.box.left;
		var py = event.clientY - globe.box.top;
		if (globe.drag) {
			var dx = event.clientX - globe.drag.x;
			var dy = event.clientY - globe.drag.y;
			globe.drag.moved = Math.max(globe.drag.moved, Math.abs(dx) + Math.abs(dy));
			if (globe.drag.moved < globe.drag.slop) return;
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
		var drag = globe.drag;
		var wasDrag = drag && drag.moved > drag.slop;
		globe.drag = null;
		if (!globe.canvas) return;
		globe.canvas.style.cursor = 'grab';
		if (wasDrag) return;
		globe.box = globe.canvas.getBoundingClientRect();
		globeTap(event.clientX - globe.box.left, event.clientY - globe.box.top);
	}

	function globePointerCancel() {
		globe.drag = null;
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
		if (!mineId || !centers[mineId]) return null;
		globe.yaw = -centers[mineId][0];
		globe.pitch = Math.max(-1, Math.min(1, centers[mineId][1]));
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
		var canvas = document.getElementById('globe-canvas');
		if (!canvas) return;
		globe.canvas = canvas;
		globe.ctx = canvas.getContext('2d');
		globeFillLegend();
		globeLayerChrome();
		globeLayerLoad(true);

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
				var buy = target && target.closest ? target.closest('[data-globe-buy]') : null;
				if (buy) {
					buy.disabled = true;
					api('/logistics/satellite', { method: 'POST', body: {} })
						.then(function () {
							toast('ماهواره در مدار است؛ حالا ترافیک کل جهان را می‌بینی.');
							globeLayerLoad(true);
						})
						.catch(function (error) {
							buy.disabled = false;
							toast(errText(error), 'error');
						});
					return;
				}
				var send = target && target.closest ? target.closest('[data-globe-send]') : null;
				if (send) globeSendShipment(send);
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
			canvas.addEventListener('pointerleave', function () {
				globe.hover = null;
			});

			var hint = document.getElementById('globe-hint');
			if (hint) hint.hidden = false;
			globeFocusOwn();
			globe.last = 0;
			globeFrame(performance.now());
		});
	}
`;
