/**
 * Interactions of the game client: the attack sheet, purchases, tab keyboard
 * support and boot. Wrapped with the core and views fragments in app-js.ts.
 */
export const APP_JS_ACTIONS = String.raw`
	var cooldownTimer = 0;
	var globeDrag = null;
	var globePickSuppressed = false;

	function missileFallback(id) {
		return { id: id, kind: 'missile', name: id, nameFa: 'موشک', damage: 0, tier: 0, speedKmPerSec: 0, unknown: true };
	}

	function ownedMissiles() {
		var inv = inventoryMap();
		var ids = [];
		var out = [];
		for (var id in inv) {
			if (id.indexOf('missile') !== 0 || !(inv[id] > 0)) continue;
			ids.push(id);
		}
		ids.sort();
		for (var i = 0; i < ids.length; i++) {
			out.push({ item: itemById(ids[i]) || missileFallback(ids[i]), owned: inv[ids[i]] });
		}
		return out;
	}

	function sheetShell(body) {
		var a = state.attack;
		var country = a.country;
		var mounted = overlay.querySelector('.sheet');
		// Re-paint in place: replacing the whole overlay replays the sheet's
		// slide-up animation and throws away its scroll position, which made
		// every tap on the quantity stepper look like the sheet reopening.
		if (mounted) {
			var eyebrow = mounted.querySelector('.eyebrow');
			if (eyebrow) eyebrow.textContent = a.result ? 'نتیجه حمله' : 'انتخاب هدف';
			var heading = mounted.querySelector('#sheet-title');
			if (heading) heading.textContent = countryLabel(country);
			var slot = mounted.querySelector('[data-sheet-body]');
			if (slot) {
				var scroll = mounted.scrollTop;
				var active = document.activeElement;
				var keeps = active && active.getAttribute ? active.getAttribute('data-action') : null;
				var delta = active && active.getAttribute ? active.getAttribute('data-delta') : null;
				slot.innerHTML = body;
				mounted.scrollTop = scroll;
				if (keeps) {
					var again = mounted.querySelector(
						'[data-action="' + keeps + '"]' + (delta === null ? '' : '[data-delta="' + delta + '"]')
					);
					if (again && !again.disabled && again !== document.activeElement) {
						again.focus({ preventScroll: true });
					}
				}
				overlay.hidden = false;
				document.body.style.overflow = 'hidden';
				return;
			}
		}
		overlay.innerHTML =
			'<div class="sheet-backdrop" data-action="sheet-close"></div>' +
			'<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
			'<div class="sheet__grip" aria-hidden="true"></div>' +
			'<div class="sheet__head"><div>' +
			'<span class="eyebrow">' + (a.result ? 'نتیجه حمله' : 'انتخاب هدف') + '</span>' +
			'<h2 class="sheet__h" id="sheet-title" tabindex="-1">' + esc(countryLabel(country)) + '</h2></div>' +
			'<button class="icon-btn" type="button" data-action="sheet-close" aria-label="بستن">✕</button></div>' +
			'<div data-sheet-body>' + body + '</div>' +
			'</div>';
		overlay.hidden = false;
		document.body.style.overflow = 'hidden';
	}

	function attackForm() {
		var a = state.attack;
		var country = a.country;
		var missiles = ownedMissiles();
		var focusButton =
			'<div class="sheet__row"><button class="btn btn--ghost btn--sm" type="button" data-action="focus-country" data-country="' +
			esc(country.id) + '">فوکوس روی نقشه و مراکز مهم</button>' +
			(a.target
				? '<span class="chip">هدف: ' + esc(a.target.nameFa) + '</span><button class="btn btn--sm btn--ghost" type="button" data-action="clear-target">حذف هدف</button>'
				: '') +
			'</div>';
		if (!missiles.length) {
			var flying = 0;
			var air = state.missiles || [];
			for (var s = 0; s < air.length; s++) {
				if (!air[s].own || air[s].resolved) continue;
				for (var m = 0; m < (air[s].missiles || []).length; m++) flying += air[s].missiles[m].quantity || 0;
			}
			var known = !!state.shop;
			var head = known ? 'موشکی در انبار نداری' : 'در حال خواندن انبار…';
			var body = known
				? '<p>بدون موشک نمی‌شود حمله کرد. از بازار موشک M1 بخر؛ ارزان‌ترین راه برای شروع.</p>'
				: '<p>فهرست موشک‌ها و موجودی انبار در حال به‌روز شدن است.</p>';
			if (flying > 0) {
				body += '<p class="small muted">' + fmt.format(flying) + ' موشک تو همین حالا در پرواز است و از انبار کم شده؛ بعد از برخورد نتیجه‌اش را می‌بینی.</p>';
			}
			return (
				'<div class="sheet__body">' +
				integrityRow(country) +
				focusButton +
				'<div class="empty"><h3>' + head + '</h3>' +
				body +
				'<button class="btn btn--primary" type="button" data-action="go-shop-from-sheet">رفتن به بازار</button></div>' +
				'</div>'
			);
		}
		var selected = a.itemId ? itemById(a.itemId) : null;
		var owned = 0;
		var inv = inventoryMap();
		if (selected) owned = inv[selected.id] || 0;
		a.qty = Math.max(1, Math.min(Math.min(50, owned) || 1, a.qty));
		var rawDamage = selected ? selected.damage * a.qty : 0;
		var parts = '';

		for (var i = 0; i < missiles.length; i++) {
			var entry = missiles[i];
			var isOn = selected && selected.id === entry.item.id;
			parts +=
				'<button class="pick" type="button" role="radio" aria-checked="' + (isOn ? 'true' : 'false') + '"' +
				' data-action="pick-missile" data-item="' + esc(entry.item.id) + '">' +
				'<div class="pick__main"><div class="pick__name">' + esc(entry.item.nameFa) + '</div>' +
				'<div class="pick__meta">آسیب ' + fmt.format(entry.item.damage) + ' · رده ' + fmt.format(entry.item.tier) +
				' · سرعت ' + fmt.format(entry.item.speedKmPerSec || 0) + ' · موجودی ' + fmt.format(entry.owned) + '</div></div>' +
				(isOn ? '<span class="chip chip--accent">انتخاب شده</span>' : '') +
				'</button>';
		}

		return (
			'<div class="sheet__body">' +
			integrityRow(country) +
			focusButton +
			'<div><div class="section-head"><h3 class="small">موشک را انتخاب کن</h3><span class="hint">سقف ۵۰ موشک در هر حمله</span></div>' +
			'<div class="picks" role="radiogroup" aria-label="انتخاب موشک">' + parts + '</div></div>' +
			'<div class="dial"><div><div class="tiny faint">تعداد</div><div class="dial__value">' + fmt.format(a.qty) + ' موشک</div></div>' +
			'<div class="stepper" role="group" aria-label="تعداد موشک">' +
			'<button type="button" data-action="attack-qty" data-delta="-1" aria-label="یکی کمتر"' + (a.qty <= 1 ? ' disabled' : '') + '>−</button>' +
			'<output>' + fmt.format(a.qty) + '</output>' +
			'<button type="button" data-action="attack-qty" data-delta="1" aria-label="یکی بیشتر"' + (a.qty >= Math.min(50, owned) ? ' disabled' : '') + '>+</button>' +
			'</div></div>' +
			'<p class="small muted">آسیب خام: <b class="num">' + fmt.format(rawDamage) + '</b> · پدافند دشمن می‌تواند بخشی از موشک‌ها را رهگیری کند و تانک‌ها آسیب را جذب می‌کنند.</p>' +
			declarationRowHtml(country.id) +
			'<button class="btn btn--primary btn--block" type="button" data-action="fire" data-cooldown data-label="شلیک ' +
			fmt.format(a.qty) + ' موشک" data-autofocus>' + (a.busy ? 'در حال شلیک…' : 'شلیک ' + fmt.format(a.qty) + ' موشک') + '</button>' +
			'</div>'
		);
	}

	function flightLabel(seconds) {
		if (seconds < 60) return fmt.format(seconds) + ' ثانیه';
		var minutes = Math.floor(seconds / 60);
		var rest = seconds % 60;
		return fmt.format(minutes) + ' دقیقه' + (rest ? ' و ' + fmt.format(rest) + ' ثانیه' : '');
	}

	function attackResultBody(result) {
		// The salvo is in the air: nothing has landed yet, and the sheet counts
		// down the flight instead of showing a damage report.
		var name = esc(result.country.nameFa || result.country.name);
		var targetName = state.attack.target ? esc(state.attack.target.nameFa) : '';
		var total = 0;
		for (var i = 0; i < (result.missiles || []).length; i++) total += result.missiles[i].quantity;
		return (
			'<div class="sheet__body">' +
			'<div class="result result--captured">' +
			'<div class="result__title">موشک‌ها در راه‌اند</div>' +
			(targetName ? '<p class="small muted">هدف: <b>' + targetName + '</b></p>' : '') +
			'<p class="small muted">' + fmt.format(total) + ' موشک به سمت ' + name + ' شلیک شد. ' +
			'فاصله ' + fmt.format(result.distanceKm) + ' کیلومتر است و با سرعت ' + fmt.format(result.speedKmPerSec) +
			' کیلومتر بر ثانیه، ' + flightLabel(result.flightSeconds) + ' بعد می‌رسد. تا آن موقع پدافند دشمن آماده می‌شود.</p>' +
			'<div class="result__grid">' +
			'<div class="result__cell"><div class="result__label">رسیدن</div><div class="result__value" data-arrive="' + result.arriveAt + '">' + flightLabel(result.flightSeconds) + '</div></div>' +
			'<div class="result__cell"><div class="result__label">فاصله</div><div class="result__value">' + fmt.format(result.distanceKm) + ' km</div></div>' +
			'<div class="result__cell"><div class="result__label">سرعت</div><div class="result__value">' + fmt.format(result.speedKmPerSec) + ' km/s</div></div>' +
			'<div class="result__cell"><div class="result__label">ماهواره</div><div class="result__value">' + (result.surprise ? 'غافلگیرانه' : 'اعلام‌شده') + '</div></div>' +
			'</div></div>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-action="attack-reset" data-autofocus>حمله دوباره</button>' +
			'<button class="btn btn--ghost" type="button" data-action="sheet-close">بستن</button>' +
			'</div></div>'
		);
	}

	function paintCooldown() {
		var a = state.attack;
		var cell = overlay.querySelector('[data-arrive]');
		if (cell) {
			var left = Math.max(0, Number(cell.getAttribute('data-arrive')) - Math.floor(Date.now() / 1000));
			cell.textContent = left > 0 ? flightLabel(left) : 'رسید';
		}
		var button = overlay.querySelector('[data-action="fire"]');
		if (!button) return;
		var left = cooldownLeft();
		if (left > 0) {
			button.disabled = true;
			button.textContent = 'شلیک تا ' + fmt.format(left) + ' ثانیه';
			return;
		}
		if (a.busy) return;
		button.disabled = false;
		button.textContent = button.getAttribute('data-label') || 'شلیک';
	}

	function stopCooldownTicker() {
		if (cooldownTimer) window.clearInterval(cooldownTimer);
		cooldownTimer = 0;
	}

	function startCooldownTicker() {
		stopCooldownTicker();
		if (cooldownLeft() <= 0) return;
		cooldownTimer = window.setInterval(function () {
			paintCooldown();
			if (cooldownLeft() <= 0) stopCooldownTicker();
		}, 1000);
	}

	function startArriveTicker() {
		stopCooldownTicker();
		cooldownTimer = window.setInterval(function () {
			paintCooldown();
			var cell = overlay.querySelector('[data-arrive]');
			if (!cell || Number(cell.getAttribute('data-arrive')) <= Math.floor(Date.now() / 1000)) stopCooldownTicker();
		}, 1000);
	}

	function renderSheet(focus) {
		var a = state.attack;
		if (!a.country) return;
		sheetShell(a.result ? attackResultBody(a.result) : attackForm());
		if (a.result) {
			startArriveTicker();
		} else {
			paintCooldown();
			startCooldownTicker();
		}
		if (focus) {
			var node = overlay.querySelector('[data-autofocus]');
			if (node) node.focus();
			else {
				var title = document.getElementById('sheet-title');
				if (title) title.focus();
			}
		}
	}

	function openAttack(countryId, target) {
		var country = findCountry(countryId);
		if (!country) return;
		state.lastFocus = document.activeElement;
		var missiles = ownedMissiles();
		state.attack = {
			country: country,
			target: target || null,
			itemId: missiles.length ? missiles[0].item.id : null,
			qty: 1,
			result: null,
			busy: false
		};
		renderSheet(true);
		// The warehouse can change a moment before this sheet opens (a purchase,
		// a battle): re-read it, so a fresh salvo is never shown as an empty one.
		var catalogue = state.shop
			? Promise.resolve()
			: fetchShop().catch(function () {
					state.shop = [];
			  });
		Promise.all([fetchMe().catch(function () {}), catalogue, fetchDeclarations().catch(function () {})])
			.then(function () {
				if (!state.attack.country || state.attack.result) return;
				var fresh = ownedMissiles();
				// Keep the airframe the player already picked; only fall back when
				// the salvo really ran out of it.
				var keeps = fresh.some(function (entry) {
					return entry.item.id === state.attack.itemId;
				});
				if (!keeps) state.attack.itemId = fresh.length ? fresh[0].item.id : null;
				renderSheet(false);
			})
			.catch(function () {});
	}

	var SITE_LABEL = {
		refinery: 'پالایشگاه',
		'power-plant': 'نیروگاه',
		port: 'بندر',
		airport: 'فرودگاه',
		barracks: 'پادگان',
		capital: 'مرکز حکومت',
		water: 'تصفیه‌خانه آب',
		telecom: 'مرکز مخابرات',
		hospital: 'بیمارستان',
		university: 'دانشگاه',
		factory: 'کارخانه',
		dam: 'سد',
		rail: 'ایستگاه راه‌آهن'
	};

	/** What each kind of site does for its country, and what its loss costs. */
	var SITE_ROLE = {
		refinery: 'نفت خام را پالایش و در انبار کشور ذخیره می‌کند؛ بدون پالایشگاه نفتی تولید نمی‌شود.',
		'power-plant': 'برق کشور را تأمین می‌کند؛ خاموشی رضایت مردم را پایین می‌آورد.',
		port: 'تنها راه کشتی: تجارت آبی و پیاده‌کردن ناوگروه بدون بندر سالم ممکن نیست.',
		airport: 'حمل‌ونقل هوایی؛ بدون فرودگاه هیچ محموله‌ای هوایی جابه‌جا نمی‌شود.',
		barracks: 'از استان در برابر حملهٔ زمینی دفاع می‌کند؛ بی‌پادگان استان راحت‌تر گرفته می‌شود.',
		capital: 'مرکز حکومت؛ روحیه و رضایت مردم را بالا نگه می‌دارد.',
		water: 'آب آشامیدنی مردم؛ قطع شدنش بزرگ‌ترین ضربه به رضایت است.',
		telecom: 'اینترنت و مخابرات مردم؛ بدون آن رضایت پایین می‌آید.',
		hospital: 'خدمات درمانی؛ تعطیلی‌اش رضایت را به‌شدت پایین می‌آورد.',
		university: 'آموزش و پژوهش؛ بدون دانشگاه پژوهشی پیش نمی‌رود.',
		factory: 'کالاها را تولید می‌کند؛ بدون کارخانه خط تولید می‌خوابد.',
		dam: 'آب را مهار می‌کند؛ شکستنش سیل و کشتار به بار می‌آورد.',
		rail: 'جابه‌جایی مردم؛ از کار افتادنش رضایت را پایین می‌آورد.'
	};

	/** One site of a country: what it is, how hurt it is, and how to hit it. */
	function openSite(countryId, site) {
		var country = findCountry(countryId);
		var services = state.globeFocus && state.globeFocus.countryId === countryId ? state.globeFocus.services : null;
		var national = services && (services.standing || []).filter(function (entry) {
			return entry.kind === site.kind;
		})[0];
		var role = SITE_ROLE[site.kind] ? '<p class="small">' + esc(SITE_ROLE[site.kind]) + '</p>' : '';
		var nationwide = national && national.count > 1
			? '<p class="small muted">در کل کشور: ' + fmt.format(national.count) + ' عدد، ' + fmt.format(national.healthPct) + '٪ سالم</p>'
			: '';
		state.globeFocus = state.globeFocus || null;
		sheetShell(
			'<div class="sheet__body">' +
				'<div class="site-sheet">' +
				'<div class="site-sheet__kind">' + esc(SITE_LABEL[site.kind] || site.kind) + '</div>' +
				'<h2 class="sheet__title">' + esc(site.nameFa) + '</h2>' +
				'<p class="small muted">' + esc(site.provinceFa) + (country ? ' · ' + esc(country.nameFa) : '') + '</p>' +
				'<div class="meter"><span style="width:' + Math.max(0, Math.min(100, site.health)) + '%"></span></div>' +
				'<p class="small">سلامت مرکز: <b>' + fmt.format(site.health) + '٪</b>' + (site.destroyed ? ' · از کار افتاده' : '') + '</p>' +
				role +
				nationwide +
				'</div>' +
				'<div class="hero__actions">' +
				'<button class="btn btn--primary" type="button" data-action="strike-site" data-country="' + esc(countryId) + '" data-site="' + esc(site.id) + '">شلیک موشک به این مرکز</button>' +
				'<button class="btn btn--ghost" type="button" data-action="sheet-close">بستن</button>' +
				'</div></div>'
		);
	}

	function openSilo(countryId, silo) {
		var country = findCountry(countryId);
		sheetShell(
			'<div class="sheet__body">' +
				'<div class="site-sheet">' +
				'<div class="site-sheet__kind">انبار موشکی</div>' +
				'<h2 class="sheet__title">' + (silo.mine ? 'انبار موشکی ما' : 'انبار موشکی دشمن') + '</h2>' +
				'<p class="small muted">' + (country ? esc(country.nameFa) : esc(countryId)) + ' · مختصات ' + silo.lat.toFixed(2) + '، ' + silo.lon.toFixed(2) + '</p>' +
				'<div class="meter"><span style="width:' + Math.max(0, Math.min(100, (silo.stored / Math.max(1, silo.capacity)) * 100)) + '%"></span></div>' +
				'<p class="small">ذخیره: <b>' + fmt.format(silo.stored) + '</b> از ' + fmt.format(silo.capacity) + ' موشک</p>' +
				'</div>' +
				'<div class="hero__actions">' +
				(silo.mine
					? ''
					: '<button class="btn btn--primary" type="button" data-action="strike-silo" data-country="' + esc(countryId) + '" data-silo="' + esc(silo.id) + '">حمله با سنگرشکن (۶ موشک)</button>') +
				'<button class="btn btn--ghost" type="button" data-action="sheet-close">بستن</button>' +
				'</div></div>'
		);
	}

	function closeSheet() {
		stopCooldownTicker();
		overlay.hidden = true;
		overlay.innerHTML = '';		document.body.style.overflow = '';
		state.attack = { country: null, itemId: null, qty: 1, result: null, busy: false };
		if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
	}

	function fireAttack() {
		var a = state.attack;
		if (!a.country || a.busy) return;
		if (!a.itemId) {
			toast('اول یک موشک انتخاب کن.', 'error');
			return;
		}
		var left = cooldownLeft();
		if (left > 0) {
			toast('تا حملهٔ بعدی ' + fmt.format(left) + ' ثانیه مانده.', 'error');
			return;
		}
		a.busy = true;
		var fireButton = overlay.querySelector('[data-action="fire"]');
		if (fireButton) {
			fireButton.disabled = true;
			fireButton.textContent = 'در حال شلیک…';
		}
		api('/attacks', {
			method: 'POST',
			body: {
				countryId: a.country.id,
				missiles: [{ itemId: a.itemId, quantity: a.qty }],
				targets: a.target
					? a.target.siloId
						? [{ siloId: a.target.siloId }]
						: [{ assetId: a.target.id }]
					: undefined
			},
			idempotency: newKey()
		})
			.then(function (result) {
				a.busy = false;
				a.result = result;
				state.cooldownUntil = Date.now() + 30000;
				state.battles = null;
				state.board = null;
				renderSheet(true);
				toast(fmt.format(a.result.missiles.reduce(function (sum, entry) { return sum + entry.quantity; }, 0)) + ' موشک در راه ' + a.result.country.nameFa, 'ok');
				return Promise.all([fetchMe().catch(function () {}), fetchCountries().catch(function () {})]).then(function () {
					if (state.tab === 'command') renderCommand();
					else if (state.tab === 'map') renderTab('map');
				});
			})
			.catch(function (err) {
				a.busy = false;
				if (err.code === 'too_many_requests') {
					state.cooldownUntil = Date.now() + Math.max(1, err.retryAfterSeconds || 30) * 1000;
				}
				toast(errText(err), 'error');
				renderSheet(false);
			});
	}

	function mutate(path, body, okMessage) {
		return api(path, { method: 'POST', body: body, idempotency: newKey() })
			.then(function (result) {
				toast(okMessage, 'ok');
				return result;
			})
			.catch(function (err) {
				toast(errText(err), 'error');
				return null;
			});
	}

	function voteLaw(lawId, node) {
		if (node) node.disabled = true;
		api('/laws', { method: 'POST', body: { lawId: lawId }, idempotency: newKey() })
			.then(function (result) {
				toast(result.messageFa || (result.passed ? 'قانون تصویب شد' : 'قانون رد شد'), result.passed ? 'ok' : 'error');
				return Promise.all([fetchState(), fetchMe().catch(function () {})]);
			})
			.then(renderState)
			.catch(function (err) {
				toast(errText(err), 'error');
				if (node) node.disabled = false;
			});
	}

	function buyItem(itemId) {
		var item = itemById(itemId);
		if (!item) return;
		var qty = state.qty[itemId] || 1;
		var button = document.querySelector('[data-action="buy"][data-item="' + itemId + '"]');
		if (button) {
			button.disabled = true;
			button.textContent = 'در حال خرید…';
		}
		api('/shop/buy', { method: 'POST', body: { itemId: itemId, quantity: qty }, idempotency: newKey() })
			.then(function (result) {
				toast('خرید انجام شد: ' + item.nameFa + ' × ' + fmt.format(result.quantity), 'ok');
				if (state.me) {
					state.me.money = result.player.money;
					state.me.incomePerDay = result.player.incomePerDay;
				}
				state.moneyBase = result.player.money;
				state.moneyAt = serverNow();
				state.qty[itemId] = 1;
				return fetchMe().catch(function () {});
			})
			.then(function () {
				if (state.tab === 'shop') renderTab('shop');
				else if (state.tab === 'command') renderCommand();
				paintMoney();
			})
			.catch(function (err) {
				toast(errText(err), 'error');
				if (state.tab === 'shop') renderTab('shop');
			});
	}

	function changeShopQty(itemId, delta) {
		var current = state.qty[itemId] || 1;
		state.qty[itemId] = Math.max(1, Math.min(50, current + delta));
		var grid = document.getElementById('shop-grid');
		if (grid) grid.innerHTML = shopGridHtml();
		var again = document.querySelector('[data-action="qty"][data-item="' + itemId + '"][data-delta="' + delta + '"]');
		if (again && !again.disabled) again.focus();
	}

	function setKind(kind) {
		state.shopKind = kind;
		var segs = document.querySelectorAll('[data-action="kind"]');
		for (var i = 0; i < segs.length; i++) {
			segs[i].setAttribute('aria-pressed', segs[i].getAttribute('data-kind') === kind ? 'true' : 'false');
		}
		var grid = document.getElementById('shop-grid');
		if (grid) grid.innerHTML = shopGridHtml();
		var hint = document.querySelector('.shop-hint');
		if (hint) hint.textContent = KIND_HINTS[kind] || '';
	}

	document.addEventListener('input', function (event) {
		var node = event.target;
		if (!node || node.id !== 'tax-rate') return;
		var cents = Number(node.value);
		if (!Number.isFinite(cents)) return;
		state.taxDraft = cents;
		var readout = document.getElementById('tax-readout');
		if (readout) readout.textContent = fmt.format(cents) + '٪';
		if (state.taxTimer) clearTimeout(state.taxTimer);
		state.taxTimer = setTimeout(function () {
			fetchTaxPreview(cents)
				.then(function () {
					if (state.tab === 'command') renderCommand();
				})
				.catch(function () {});
		}, 220);
	});

	document.addEventListener('pointerdown', function (event) {
		var pad = event.target && event.target.closest ? event.target.closest('[data-drag="globe"]') : null;
		if (!pad) return;
		globeDrag = { x: event.clientX, spin: Number(state.globeSpin) || 0, moved: 0, pad: pad };
		if (pad.setPointerCapture) {
			try { pad.setPointerCapture(event.pointerId); } catch (err) { /* pointer already gone */ }
		}
	});

	document.addEventListener('pointermove', function (event) {
		if (!globeDrag) return;
		var stage = globeDrag.pad.querySelector('.globe3d__stage');
		if (!stage) return;
		var dx = event.clientX - globeDrag.x;
		if (Math.abs(dx) > globeDrag.moved) globeDrag.moved = Math.abs(dx);
		state.globeSpin = globeDrag.spin + dx * 0.55;
		stage.style.setProperty('--spin', Math.round(state.globeSpin) + 'deg');
	});

	document.addEventListener('pointerup', function () {
		if (!globeDrag) return;
		globePickSuppressed = globeDrag.moved > 6;
		globeDrag = null;
	});

	document.addEventListener('click', function (event) {
		var node = event.target && event.target.closest
			? event.target.closest('[data-action], [data-go], [role="tab"], [data-dock], [data-more-close]')
			: null;
		if (!node) return;

		if (node.getAttribute('data-dock') === 'more') {
			toggleMore();
			return;
		}
		if (node.hasAttribute('data-more-close')) {
			closeMore(true);
			return;
		}

		if (node.getAttribute('role') === 'tab') {
			var tabName = node.getAttribute('data-tab');
			if (!tabName) return;
			selectTab(tabName);
			loadTab(tabName, false);
			return;
		}

		var go = node.getAttribute('data-go');
		if (go) {
			selectTab(go);
			loadTab(go, false);
			window.scrollTo({ top: 0 });
			return;
		}

		var action = node.getAttribute('data-action');
		if (!action) return;

		if (action === 'declare-war') {
			var target = node.getAttribute('data-country');
			if (!target) return;
			node.disabled = true;
			api('/diplomacy/war-declarations', { method: 'POST', body: { targetId: target } })
				.then(function (data) {
					toast('اعلام جنگ رسمی ثبت شد؛ حمله ' + flightLabel((data.declaration && data.declaration.secondsLeft) || 86400) + ' بعد آزاد است.', 'ok');
					return Promise.all([fetchDeclarations().catch(function () {}), fetchMe().catch(function () {})]);
				})
				.then(function () {
					if (state.attack && state.attack.country) renderSheet(false);
					if (state.tab === 'war') renderWar();
				})
				.catch(function (err) {
					node.disabled = false;
					toast(errText(err), 'error');
				});
			return;
		}

		if (action === 'pick-province') {
			if (globePickSuppressed) { globePickSuppressed = false; return; }
			var provinceId = node.getAttribute('data-province');
			if (!provinceId) return;
			state.warForm.province = provinceId;
			renderWar();
			return;
		}

		if (action === 'retry') {
			loadTab(node.getAttribute('data-tab') || state.tab, true);
			return;
		}
		if (action === 'logout') {
			if (window.confirm('از حساب خارج شوی؟ برای برگشت باید با گوگل یا رمز عبورت وارد شوی.')) {
				closeMore(false);
				logout();
			}
			return;
		}
		if (action === 'attack') {
			openAttack(node.getAttribute('data-country'));
			return;
		}
		if (action === 'focus-country') {
			closeSheet();
			selectTab('map');
			loadTab('map', false);
			globeFocusCountry(node.getAttribute('data-country'));
			return;
		}
		if (action === 'clear-target') {
			state.attack.target = null;
			renderSheet(false);
			return;
		}
		if (action === 'unfocus') {
			globeUnfocus();
			return;
		}
		if (action === 'strike-silo') {
			var siloCountry = node.getAttribute('data-country');
			var silo = state.globeFocus && state.globeFocus.silos ? state.globeFocus.silos.filter(function (entry) {
				return entry.id === node.getAttribute('data-silo');
			})[0] : null;
			if (silo) {
				openAttack(siloCountry, { siloId: silo.id, nameFa: 'انبار موشکی (' + fmt.format(silo.stored) + ' موشک)' });
			}
			return;
		}
		if (action === 'strike-site') {
			var strikeCountry = node.getAttribute('data-country');
			var strikeSite = state.globeFocus && state.globeFocus.sites.filter(function (entry) {
				return entry.id === node.getAttribute('data-site');
			})[0];
			if (strikeSite) openAttack(strikeCountry, strikeSite);
			return;
		}
		if (action === 'open-site') {
			var focusCountry = state.globeFocus && state.globeFocus.countryId;
			var site = state.globeFocus && state.globeFocus.sites.filter(function (entry) {
				return entry.id === node.getAttribute('data-site');
			})[0];
			if (focusCountry && site) openSite(focusCountry, site);
			return;
		}
		if (action === 'open-silo') {
			var siloCountry = state.globeFocus && state.globeFocus.countryId;
			var silo = state.globeFocus && (state.globeFocus.silos || []).filter(function (entry) {
				return entry.id === node.getAttribute('data-silo');
			})[0];
			if (siloCountry && silo) openSilo(siloCountry, silo);
			return;
		}
		if (action === 'pick-missile') {
			state.attack.itemId = node.getAttribute('data-item');
			state.attack.qty = 1;
			renderSheet(false);
			return;
		}
		if (action === 'factory-batches') {
			var factoryId = node.getAttribute('data-asset');
			var step = Number(node.getAttribute('data-delta'));
			var factory = (state.factoryRows || []).filter(function (entry) {
				return entry.id === factoryId;
			})[0];
			if (!factory || factory.busy) return;
			var next = Math.max(0, Math.min(factory.maxBatches, factory.batches + step));
			if (next === factory.batches) return;
			factory.busy = true;
			factory.batches = next;
			renderFactories();
			api('/factories/' + encodeURIComponent(factoryId), { method: 'PATCH', body: { batches: next } })
				.then(function (data) {
					state.factoryRows = (state.factoryRows || []).map(function (entry) {
						return entry.id === factoryId ? data.factory : entry;
					});
					renderFactories();
				})
				.catch(function (err) {
					toast(errText(err), 'error');
					fetchFactories().then(renderFactories).catch(function () {});
				});
			return;
		}
		if (action === 'attack-qty') {
			var delta = Number(node.getAttribute('data-delta'));
			var owned = inventoryMap()[state.attack.itemId] || 0;
			state.attack.qty = Math.max(1, Math.min(Math.min(50, owned), state.attack.qty + delta));
			renderSheet(false);
			return;
		}
		if (action === 'fire') {
			fireAttack();
			return;
		}
		if (action === 'attack-reset') {
			state.attack.result = null;
			renderSheet(true);
			return;
		}
		if (action === 'sheet-close') {
			closeSheet();
			return;
		}
		if (action === 'go-shop-from-sheet') {
			closeSheet();
			selectTab('shop');
			loadTab('shop', false);
			return;
		}
		if (action === 'qty') {
			changeShopQty(node.getAttribute('data-item'), Number(node.getAttribute('data-delta')));
			return;
		}
		if (action === 'buy') {
			buyItem(node.getAttribute('data-item'));
			return;
		}
		if (action === 'seg') {
			var group = node.getAttribute('data-group');
			var view = node.getAttribute('data-view');
			if (group === 'gov') { state.govTab = view; renderState(); }
			if (group === 'ind') { state.indTab = view; renderIndustry(); }
			if (group === 'war') { state.warTab = view; renderWar(); }
			return;
		}
		if (action === 'law') {
			voteLaw(node.getAttribute('data-law'), node);
			return;
		}
		if (action === 'bloc-create') {
			var blocName = document.getElementById('bloc-name');
			mutate('/blocs', { nameFa: blocName ? blocName.value.trim() : '', kind: 'defense' }, 'اتحاد ساخته شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'bloc-join' || action === 'bloc-leave') {
			var blocId = node.getAttribute('data-bloc');
			var path = '/blocs/' + encodeURIComponent(blocId) + (action === 'bloc-join' ? '/join' : '/leave');
			mutate(path, {}, action === 'bloc-join' ? 'به اتحاد پیوستی' : 'از اتحاد بیرون آمدی')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'tributes-collect') {
			api('/tributes/collect', { method: 'POST', body: {}, idempotency: newKey() })
				.then(function (result) {
					var paid = Number(result && result.paid) || 0;
					var missed = Number(result && result.missed) || 0;
					if (paid > 0) toast('خراج وصول شد: ' + money(paid), 'ok');
					else if (missed > 0) toast('پول کافی نبود؛ ' + money(missed) + ' عقب افتاد و اعتبار جهانی کم شد.', 'error');
					else toast('خراجی برای وصول نبود.', 'ok');
					return fetchState();
				})
				.then(renderState)
				.catch(function (err) { toast(errText(err), 'error'); });
			return;
		}
		if (action === 'demand-send') {
			var demandTarget = document.querySelector('[data-demand-field="target"]');
			var moneyInput = document.querySelector('[data-demand-field="moneyPerDay"]');
			var oilInput = document.querySelector('[data-demand-field="oilPerDay"]');
			var daysInput = document.querySelector('[data-demand-field="days"]');
			if (!demandTarget || !demandTarget.value) { toast('اول طرف مقابل را انتخاب کن.', 'error'); return; }
			var terms = {
				moneyPerDay: Number((moneyInput && moneyInput.value) || 0),
				oilPerDay: Number((oilInput && oilInput.value) || 0),
				days: Number((daysInput && daysInput.value) || 0),
			};
			if (terms.moneyPerDay <= 0 && terms.oilPerDay <= 0) { toast('یا پول یا نفت را نام ببر.', 'error'); return; }
			mutate('/demands', { toPlayerId: demandTarget.value, terms: terms }, 'باج اعلام شد.')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'demand-pay' || action === 'demand-refuse') {
			var demandId = node.getAttribute('data-demand');
			if (!demandId) return;
			var pay = action === 'demand-pay';
			api('/demands/' + encodeURIComponent(demandId) + '/answer', {
				method: 'POST',
				body: { answer: pay ? 'pay' : 'refuse' },
				idempotency: newKey(),
			})
				.then(function (result) {
					toast(pay ? 'باج پذیرفته شد؛ پرداخت روزانه شروع شد.' : 'رد کردی؛ جنگ رسمی شروع شد.', pay ? 'ok' : 'error');
					return fetchState();
				})
				.then(renderState)
				.catch(function (err) { toast(errText(err), 'error'); });
			return;
		}
		if (action === 'cyber-run') {
			var cyberTarget = document.getElementById('cyber-target');
			if (!cyberTarget || !cyberTarget.value) { toast('اول کشور هدف را انتخاب کن.', 'error'); return; }
			state.cyber.busy = true;
			api('/cyber', { method: 'POST', body: { targetCountryId: cyberTarget.value, kind: node.getAttribute('data-kind') }, idempotency: newKey() })
				.then(function (result) {
					state.cyber.result = result;
					toast(result.success ? 'عملیات موفق بود' : 'عملیات نافرجام ماند', result.success ? 'ok' : 'error');
					renderState();
				})
				.catch(function (err) { toast(errText(err), 'error'); })
				.then(function () { return fetchMe().catch(function () {}); });
			return;
		}
		if (action === 'trade-select') {
			state.tradeSel = node.getAttribute('data-commodity');
			renderIndustry();
			return;
		}
		if (action === 'trade-side') {
			state.tradeSide = node.getAttribute('data-side') === 'sell' ? 'sell' : 'buy';
			renderIndustry();
			return;
		}
		if (action === 'order-submit') {
			var quote = tradeSelected();
			if (!quote) return;
			var qtyField = document.getElementById('order-qty');
			var priceField = document.getElementById('order-price');
			var side = node.getAttribute('data-side') === 'sell' ? 'sell' : 'buy';
			var orderQty = Number(qtyField ? qtyField.value : 0);
			var orderPrice = Number(priceField ? priceField.value : 0);
			var picked = [];
			var boxes = document.querySelectorAll('[data-order-mode]');
			for (var b = 0; b < boxes.length; b++) if (boxes[b].checked) picked.push(boxes[b].value);
			if (!orderQty || orderQty < 1) { toast('تعداد را درست بزن.', 'error'); return; }
			if (!orderPrice || orderPrice < 1) { toast('قیمت را درست بزن.', 'error'); return; }
			if (!picked.length) { toast('دست‌کم یک روش حمل را انتخاب کن.', 'error'); return; }
			state.tradeModes = picked;
			var order = { commodityId: quote.id, side: side, quantity: Math.floor(orderQty), price: Math.floor(orderPrice), modes: picked };
			node.disabled = true;
			mutate('/trade/orders', order, side === 'buy' ? 'درخواست خرید ثبت شد' : 'درخواست فروش ثبت شد')
				.then(fetchIndustry)
				.then(renderIndustry)
				.then(function () { return fetchMe().catch(function () {}); })
				.catch(function () { node.disabled = false; });
			return;
		}
		if (action === 'order-accept') {
			var requestId = node.getAttribute('data-request');
			if (!requestId) return;
			var acceptQty = document.querySelector('[data-accept-qty="' + requestId + '"]');
			var acceptMode = document.querySelector('[data-accept-mode="' + requestId + '"]');
			var howMany = Number(acceptQty ? acceptQty.value : 0);
			if (!howMany || howMany < 1) { toast('تعداد را درست بزن.', 'error'); return; }
			var accept = { quantity: Math.floor(howMany) };
			if (acceptMode) accept.mode = acceptMode.value;
			node.disabled = true;
			mutate('/trade/orders/' + encodeURIComponent(requestId) + '/accept', accept, 'درخواست قبول شد')
				.then(function (result) {
					var fills = (result && result.fills) || [];
					var units = 0;
					var cash = 0;
					for (var i = 0; i < fills.length; i++) { units += fills[i].quantity; cash += fills[i].total; }
					if (units) toast('معامله شد: ' + fmt.format(units) + ' واحد به ارزش ' + money(cash) + '؛ محموله راه افتاد.', 'ok');
					return fetchIndustry();
				})
				.then(renderIndustry)
				.then(function () { return fetchMe().catch(function () {}); })
				.catch(function () { node.disabled = false; });
			return;
		}
		if (action === 'order-cancel') {
			var orderId = node.getAttribute('data-order');
			if (!orderId) return;
			node.disabled = true;
			mutate('/trade/orders/' + encodeURIComponent(orderId) + '/cancel', {}, 'سفارش لغو شد')
				.then(function () { return fetchIndustry(); })
				.then(renderIndustry)
				.then(function () { return fetchMe().catch(function () {}); })
				.catch(function () { node.disabled = false; });
			return;
		}
		if (action === 'line-build') {
			var lineItem = document.getElementById('line-item');
			if (!lineItem) return;
			mutate('/production', { itemId: lineItem.value }, 'خط تولید ساخته شد')
				.then(function () { return fetchIndustry(); })
				.then(renderIndustry);
			return;
		}
		if (action === 'factory-build') {
			node.disabled = true;
			var typeId = node.getAttribute('data-type');
			if (!typeId) {
				var picker = document.getElementById('factory-type');
				typeId = picker ? picker.value : null;
			}
			api('/factories', { method: 'POST', body: typeId ? { typeId: typeId } : {}, idempotency: newKey() })
				.then(function (result) {
					toast(result.factory.nameFa + ' در ' + result.factory.provinceFa + ' ساخته شد؛ روی نقشه پیداست.', 'ok');
					return Promise.all([fetchIndustry(), fetchFactories(), fetchMe().catch(function () {})]);
				})
				.then(function () {
					renderIndustry();
					renderFactories();
				})
				.catch(function (err) {
					node.disabled = false;
					toast(errText(err), 'error');
				});
			return;
		}
		if (action === 'research') {
			mutate('/research', { techId: node.getAttribute('data-tech') }, 'پژوهش آغاز شد')
				.then(function () { return fetchIndustry(); })
				.then(renderIndustry);
			return;
		}
		if (action === 'treaty-propose') {
			var treatyTarget = document.getElementById('treaty-target');
			var treatyKind = document.getElementById('treaty-kind');
			if (!treatyTarget || !treatyTarget.value) { toast('کشور طرف پیمان را انتخاب کن.', 'error'); return; }
			mutate('/diplomacy/treaties', { kind: treatyKind.value, targetId: treatyTarget.value }, 'پیشنهاد پیمان فرستاده شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'treaty-break') {
			mutate('/diplomacy/treaties/' + encodeURIComponent(node.getAttribute('data-treaty')) + '/break', {}, 'پیمان شکسته شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'sanction-impose') {
			var sanctionTarget = document.getElementById('sanction-target');
			var severity = document.getElementById('sanction-severity');
			var reason = document.getElementById('sanction-reason');
			if (!sanctionTarget || !sanctionTarget.value) { toast('کشور را انتخاب کن.', 'error'); return; }
			mutate('/diplomacy/sanctions', {
				targetId: sanctionTarget.value,
				severity: Number(severity ? severity.value : 1),
				reason: reason ? reason.value : ''
			}, 'تحریم اعمال شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'resolution-propose') {
			var resKind = document.getElementById('resolution-kind');
			var resTarget = document.getElementById('resolution-target');
			var resTitle = document.getElementById('resolution-title');
			var resBody = document.getElementById('resolution-body');
			if (!resTitle || !resTitle.value.trim()) { toast('عنوان قطعنامه را بنویس.', 'error'); return; }
			mutate('/diplomacy/resolutions', {
				kind: resKind ? resKind.value : 'condemn',
				titleFa: resTitle.value.trim(),
				bodyFa: resBody ? resBody.value.trim() : '',
				targetCountryId: resTarget && resTarget.value ? resTarget.value : null
			}, 'قطعنامه ثبت شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'resolution-vote') {
			mutate('/diplomacy/resolutions/' + encodeURIComponent(node.getAttribute('data-resolution')) + '/vote', { vote: node.getAttribute('data-vote') }, 'رأی ثبت شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'network-build') {
			var networkTarget = document.getElementById('network-target');
			var level = document.getElementById('network-level');
			if (!networkTarget || !networkTarget.value) { toast('کشور هدف را انتخاب کن.', 'error'); return; }
			mutate('/diplomacy/networks', { targetId: networkTarget.value, level: Number(level ? level.value : 1) }, 'شبکه ساخته شد')
				.then(function () { return fetchState(); })
				.then(renderState);
			return;
		}
		if (action === 'loan-borrow' || action === 'loan-repay') {
			var amountInput = document.getElementById('loan-amount');
			var amount = Number(amountInput ? amountInput.value : 0);
			if (!amount || amount < 1) { toast('مبلغ را درست بزن.', 'error'); return; }
			mutate('/bank/' + (action === 'loan-borrow' ? 'borrow' : 'repay'), { amount: amount }, action === 'loan-borrow' ? 'وام گرفتی' : 'بازپرداخت شد')
				.then(function () { return Promise.all([fetchMe(), fetchState()]); })
				.then(renderState);
			return;
		}
		if (action === 'utility-upgrade') {
			var kind = node.getAttribute('data-kind') || 'water';
			mutate('/utilities/upgrade', { kind }, 'سطح تازه ساخته شد').then(function () {
				return Promise.all([fetchMe(), fetchState()]);
			}).then(renderCommand);
			return;
		}
		if (action === 'tax-save') {
			var rate = document.getElementById('tax-rate');
			if (!rate) return;
			var savedCents = Number(rate.value);
			mutate('/policy/tax', { cents: savedCents }, 'نرخ مالیات ثبت شد')
				.then(function () {
					state.taxDraft = null;
					return Promise.all([fetchMe(), fetchState(), fetchTaxPreview(savedCents)]);
				})
				.then(renderCommand);
			return;
		}
		if (action === 'tax-pick') {
			var pick = Number(node.getAttribute('data-cents'));
			if (!Number.isFinite(pick)) return;
			state.taxDraft = pick;
			fetchTaxPreview(pick)
				.then(renderCommand)
				.catch(function () { renderCommand(); });
			return;
		}
		if (action === 'ground-launch') {
			var invCountry = document.getElementById('invade-country');
			var invProvince = document.getElementById('invade-province');
			var invMode = document.getElementById('invade-mode');
			var invTanks = document.getElementById('invade-tanks');
			var invTroops = document.getElementById('invade-troops');
			if (!invCountry || !invCountry.value || !invProvince || !invProvince.value) {
				toast('اول کشور و استان را انتخاب کن.', 'error');
				return;
			}
			mutate('/ground/launch', {
				countryId: invCountry.value,
				provinceId: invProvince.value,
				mode: invMode ? invMode.value : 'apc',
				tanks: Number(invTanks ? invTanks.value : 0) || 0,
				troops: Number(invTroops ? invTroops.value : 0) || 0
			}, 'نیرو اعزام شد؛ محموله در راه است')
				.then(function () { return Promise.all([fetchWar(), fetchMe()]); })
				.then(function () { renderWar(); })
				.then(renderState);
			return;
		}
		if (action === 'repair') {
			var assetId = node.getAttribute('data-asset');
			mutate('/infrastructure/repair', { assetId: assetId }, 'زیرساخت بازسازی شد')
				.then(function () { return Promise.all([fetchWar(), fetchMe()]); })
				.then(function () { renderWar(); })
				.then(renderState);
			return;
		}
		if (action === 'event-respond') {
			mutate('/events/' + encodeURIComponent(node.getAttribute('data-event')) + '/respond', { choiceId: node.getAttribute('data-choice') }, 'پاسخ ثبت شد')
				.then(function () { return fetchEvents(); })
				.then(renderEvents)
				.then(function () { return fetchMe().catch(function () {}); });
			return;
		}
		if (action === 'kind') {
			setKind(node.getAttribute('data-kind'));
			return;
		}
		if (action === 'clear-search') {
			state.mapQuery = '';
			renderTab('map');
			return;
		}
	});

	document.addEventListener('change', function (event) {
		var node = event.target;
		if (!node || !node.id) return;
		if (node.id === 'factory-type') {
			var option = node.options[node.selectedIndex];
			var price = Number(option && option.getAttribute('data-price')) || 0;
			var readout = document.getElementById('factory-price');
			if (readout) readout.textContent = money(price);
			var buildBtn = document.querySelector('[data-action="factory-build"]');
			if (buildBtn) buildBtn.disabled = price > 0 && ((state.me && state.me.money) || 0) < price;
			return;
		}

		if (node.id === 'invade-country' && node.value) {
			state.warForm.country = node.value;
			fetchProvinces(node.value)
				.then(function () { renderWar(); })
				.catch(function (err) { toast(errText(err), 'error'); });
		}
		if (node.id === 'tax-rate') {
			var note = node.parentNode.querySelector('[data-tax-note]');
			if (note) note.textContent = 'نرخ هر نفر: ' + fmt.format(Number(node.value) / 100) + ' سنت در روز';
		}
	});

	tabbar.addEventListener('keydown', function (event) {
		if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
		var tabs = Array.prototype.slice.call(tabbar.querySelectorAll('[role="tab"]'));
		var current = tabs.indexOf(document.activeElement);
		if (current < 0) return;
		event.preventDefault();
		var next = current;
		if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = tabs.length - 1;
		else if (event.key === 'ArrowLeft') next = Math.min(tabs.length - 1, current + 1);
		else next = Math.max(0, current - 1);
		tabs[next].focus();
		selectTab(tabs[next].getAttribute('data-tab'));
		loadTab(tabs[next].getAttribute('data-tab'), false);
	});

	document.addEventListener('keydown', function (event) {
		if (overlay.hidden) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			closeSheet();
			return;
		}
		if (event.key !== 'Tab') return;
		var focusables = overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
		if (!focusables.length) return;
		var first = focusables[0];
		var last = focusables[focusables.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	});

	document.addEventListener('keydown', function (event) {
		var sheetEl = document.getElementById('more-sheet');
		if (!sheetEl || sheetEl.hidden) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			closeMore(true);
			return;
		}
		if (event.key !== 'Tab') return;
		var focusables = sheetEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
		if (!focusables.length) return;
		var first = focusables[0];
		var last = focusables[focusables.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	});

	refreshBtn.addEventListener('click', function () {
		loadTab(state.tab, true).then(function () {
			toast('به‌روز شد', 'ok');
		});
	});

	function init() {
		var params = new URLSearchParams(window.location.search);
		var ticket = params.get('setup') || '';
		var authError = params.get('auth_error') || '';
		startClock();
		loadFrontline();
		showGate();
		if (authError) gateMessage(gateAlert, authErrorText(authError));
		if (ticket) showSetup(ticket);
		if (ticket || authError) window.history.replaceState({}, '', '/');
		if (ticket) return;
		api('/auth/session').then(
			function () {
				openLobby();
			},
			function () {}
		);
	}

	init();
`;
