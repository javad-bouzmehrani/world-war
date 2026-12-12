/**
 * Views of the game client: skeletons, the five tab panels, empty and error
 * states. Every string here is product copy in Persian, not placeholder text.
 */
export const APP_JS_VIEWS = String.raw`
	function skeletonLines(count, width) {
		var out = '';
		for (var i = 0; i < count; i++) {
			out += '<div class="skeleton" style="height:12px;width:' + (width || 70) + '%"></div>';
		}
		return out;
	}

	function skeletonRows(count) {
		var out = '<div class="card"><div class="rows">';
		for (var i = 0; i < count; i++) {
			out +=
				'<div class="row"><div class="skeleton" style="width:38px;height:38px;border-radius:10px"></div>' +
				'<div class="row__main"><div class="skeleton" style="height:13px;width:52%"></div>' +
				'<div class="skeleton" style="height:9px;width:100%"></div></div></div>';
		}
		return out + '</div></div>';
	}

	function skeletonPanel(tab) {
		if (tab === 'command') {
			return (
				'<div class="hero"><div class="skeleton" style="height:11px;width:90px"></div>' +
				'<div class="skeleton" style="height:42px;width:62%;margin-top:14px"></div>' +
				'<div class="skeleton" style="height:12px;width:44%;margin-top:12px"></div>' +
				'<div class="skeleton" style="height:44px;width:100%;margin-top:20px"></div></div>' +
				skeletonRows(3)
			);
		}
		var head =
			'<div class="screen-head"><div><div class="skeleton" style="height:26px;width:170px"></div>' +
			'<div class="skeleton" style="height:12px;width:260px;margin-top:10px"></div></div></div>';
		return head + skeletonRows(4);
	}

	function errorPanel(tab, message) {
		return (
			'<div class="empty" role="alert">' +
			'<h3>به داده‌ها نرسیدیم</h3>' +
			'<p>' + esc(message) + '</p>' +
			'<button class="btn btn--primary" type="button" data-action="retry" data-tab="' + esc(tab) + '">تلاش دوباره</button>' +
			'</div>'
		);
	}

	function inventoryMap() {
		var map = {};
		var list = (state.me && state.me.inventory) || [];
		for (var i = 0; i < list.length; i++) map[list[i].itemId] = list[i].quantity;
		return map;
	}

	function itemById(id) {
		var items = state.shop || [];
		for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
		return null;
	}

	function countOfKind(map, kind) {
		var items = state.shop || [];
		var total = 0;
		for (var i = 0; i < items.length; i++) {
			if (items[i].kind === kind) total += map[items[i].id] || 0;
		}
		return total;
	}

	function findCountry(id) {
		var list = state.countries || [];
		for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
		return null;
	}

	function countryLabel(country) {
		if (!country) return '';
		return (country.flag ? country.flag + ' ' : '') + (country.nameFa || country.name || country.id);
	}

	function integrityRow(country) {
		var pct = percent(country.integrity, country.maxIntegrity);
		var tone = pct >= 60 ? '' : pct >= 30 ? ' bar--warn' : ' bar--danger';
		return (
			'<div class="bar' + tone + '"><span style="width:' + pct + '%"></span></div>' +
			'<div class="row__meta"><span>یکپارچگی ' + fmt.format(country.integrity) + ' از ' + fmt.format(country.maxIntegrity) + '</span></div>'
		);
	}

	function attackButton(country, small) {
		return (
			'<button class="btn ' + (small ? 'btn--sm btn--primary' : 'btn--primary') + '" type="button" data-action="attack" data-country="' +
			esc(country.id) + '" data-cooldown data-label="حمله">حمله</button>'
		);
	}

	function statCell(label, value) {
		return '<div class="stat"><div class="stat__label">' + esc(label) + '</div><div class="stat__value">' + esc(value) + '</div></div>';
	}

	function renderCommand() {
		var me = state.me;
		if (!me) return;
		var inv = inventoryMap();
		var owned = me.countries || [];
		var enemies = (state.countries || [])
			.filter(function (c) {
				return c.ownerId && c.ownerId !== me.id;
			})
			.sort(function (a, b) {
				return a.integrity - b.integrity;
			})
			.slice(0, 3);

		var html =
			'<div class="hero">' +
			'<span class="eyebrow">خزانه تو</span>' +
			'<div class="hero__money" data-live-money aria-live="off">—</div>' +
			'<p class="hero__line"><span class="live-dot" aria-hidden="true"></span><span>درآمد زنده هر ساعت</span>' +
			'<b class="num">' + esc(money(hourlyIncome(me))) + '</b>' +
			'<span aria-hidden="true">·</span><span>اعتماد <b class="num">' + fmt.format(me.trust || 0) + '</b></span>' +
			'</p>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-go="map">حمله به یک کشور</button>' +
			'<button class="btn btn--ghost" type="button" data-go="shop">خرید معدن و موشک</button>' +
			'</div>' +
			'<div class="stats">' +
			statCell('معدن و مزرعه', fmt.format(countOfKind(inv, 'mine') + countOfKind(inv, 'farm'))) +
			statCell('موشک آماده', fmt.format(countOfKind(inv, 'missile'))) +
			statCell('پدافند', fmt.format(countOfKind(inv, 'defense'))) +
			statCell('نبرد برده', fmt.format(me.attacksWon || 0)) +
			'</div>' +
			'</div>' +
			'<div class="cmd-grid">' +
			'<section class="card" aria-labelledby="h-my-countries">' +
			'<div class="section-head"><h2 id="h-my-countries">کشورهای تو</h2><span class="hint num">' +
			fmt.format(owned.length) + ' کشور</span></div>' +
			(owned.length
				? '<div class="rows">' +
					owned
						.map(function (c) {
							return (
								'<div class="row"><span class="row__flag" aria-hidden="true">' + esc(c.flag || '🏳️') + '</span>' +
								'<div class="row__main"><div class="row__title"><span class="row__name">' + esc(c.nameFa || c.name) +
								'</span><span class="chip chip--ok">تحت کنترل تو</span></div>' + integrityRow(c) + '</div></div>'
							);
						})
						.join('') +
					'</div>'
				: '<div class="empty"><h3>هنوز کشوری نداری</h3><p>با حمله به یک کشور و صفر کردن یکپارچگی‌اش، پرچم آن بالا می‌رود.</p><button class="btn btn--primary" type="button" data-go="map">رفتن به نقشه</button></div>') +
			'</section>' +
			'<section class="card" aria-labelledby="h-targets">' +
			'<div class="section-head"><h2 id="h-targets">هدف‌های نزدیک</h2><button class="btn btn--sm btn--ghost" type="button" data-go="map">همه نقشه</button></div>' +
			(enemies.length
				? '<div class="rows">' +
					enemies
						.map(function (c) {
							return (
								'<div class="row"><span class="row__flag" aria-hidden="true">' + esc(c.flag || '🏳️') + '</span>' +
								'<div class="row__main"><div class="row__title"><span class="row__name">' + esc(c.nameFa || c.name) + '</span></div>' +
								'<div class="row__meta"><span>مالک: ' + esc(c.ownerName || 'ناشناس') + '</span><span class="num">' +
								fmt.format(percent(c.integrity, c.maxIntegrity)) + '٪</span></div>' +
								'<div class="bar' + (percent(c.integrity, c.maxIntegrity) < 30 ? ' bar--danger' : '') + '"><span style="width:' +
								percent(c.integrity, c.maxIntegrity) + '%"></span></div></div>' +
								'<div class="row__end">' + attackButton(c, true) + '</div></div>'
							);
						})
						.join('') +
					'</div>'
				: '<div class="empty"><h3>دشمنی در دسترس نیست</h3><p>همه کشورهای مالک‌دار از تو قوی‌ترند یا هنوز کسی وارد بازی نشده. از بازار موشک بخر تا آماده باشی.</p><button class="btn btn--ghost" type="button" data-go="shop">خرید موشک</button></div>') +
			'</section>' +
			'</div>' +
			taxCardHtml() +
			utilityCardHtml();

		panels.command.innerHTML = html;
		paintMoney();
	}

	function mapGroupsHtml() {
		var me = state.me;
		var query = state.mapQuery.trim().toLowerCase();
		var list = (state.countries || []).filter(function (c) {
			if (!query) return true;
			return (
				(c.nameFa || '').toLowerCase().indexOf(query) >= 0 ||
				(c.name || '').toLowerCase().indexOf(query) >= 0 ||
				c.id.indexOf(query) >= 0 ||
				(c.ownerName || '').toLowerCase().indexOf(query) >= 0
			);
		});
		var mine = list.filter(function (c) {
			return me && c.ownerId === me.id;
		});
		var enemies = list.filter(function (c) {
			return c.ownerId && (!me || c.ownerId !== me.id);
		});
		var free = list.filter(function (c) {
			return !c.ownerId;
		});

		function group(title, rows, emptyText) {
			return (
				'<section class="map-group"><h3>' + esc(title) + ' · ' + fmt.format(rows.length) + '</h3>' +
				(rows.length ? '<div class="card"><div class="rows">' + rows.join('') + '</div></div>' : '<p class="hint">' + esc(emptyText) + '</p>') +
				'</section>'
			);
		}

		var mineRows = mine.map(function (c) {
			return (
				'<div class="row"><span class="row__flag" aria-hidden="true">' + esc(c.flag || '🏳️') + '</span>' +
				'<div class="row__main"><div class="row__title"><span class="row__name">' + esc(c.nameFa || c.name) + '</span><span class="chip chip--ok">مال تو</span></div>' +
				integrityRow(c) + '</div></div>'
			);
		});

		var enemyRows = enemies.map(function (c) {
			return (
				'<div class="row"><span class="row__flag" aria-hidden="true">' + esc(c.flag || '🏳️') + '</span>' +
				'<div class="row__main"><div class="row__title"><span class="row__name">' + esc(c.nameFa || c.name) + '</span></div>' +
				'<div class="row__meta"><span>مالک: ' + esc(c.ownerName || 'ناشناس') + '</span></div>' +
				integrityRow(c) + '</div>' +
				'<div class="row__end">' + attackButton(c) + '</div></div>'
			);
		});

		var freeRows = free.map(function (c) {
			return (
				'<div class="row"><span class="row__flag" aria-hidden="true">' + esc(c.flag || '🏳️') + '</span>' +
				'<div class="row__main"><div class="row__title"><span class="row__name">' + esc(c.nameFa || c.name) + '</span></div>' +
				'<div class="row__meta"><span>بی‌مالک · منتظر اولین ورود</span></div></div>' +
				'<span class="chip">آزاد</span></div>'
			);
		});

		if (!list.length) {
			return '<div class="empty"><h3>کشوری با این نام نیست</h3><p>املای دیگری امتحان کن یا جستجو را پاک کن.</p><button class="btn btn--ghost" type="button" data-action="clear-search">پاک کردن جستجو</button></div>';
		}

		return group('کشورهای تو', mineRows, 'هنوز کشوری در کنترل تو نیست.') +
			group('هدف‌ها', enemyRows, 'کشور مالک‌داری برای حمله نیست.') +
			group('کشورهای آزاد', freeRows, 'همه کشورها مالک دارند.');
	}

	function globeCardHtml() {
		return (
			'<div class="globe" id="globe-card">' +
			'<div class="globe__hud"><span class="globe__stat">فعال <b id="globe-active">۰</b></span><span class="globe__stat">آزاد <b id="globe-free">۰</b></span></div>' +
			'<div class="globe__zoom" role="group" aria-label="بزرگ‌نمایی کره">' +
			'<button type="button" class="globe__zoombtn" data-globe-zoom="in" aria-label="بزرگ‌تر">+</button>' +
			'<button type="button" class="globe__zoombtn" data-globe-zoom="out" aria-label="کوچک‌تر">−</button>' +
			'<button type="button" class="globe__zoombtn globe__zoombtn--reset" data-globe-zoom="reset" aria-label="نمای کامل">⌂</button>' +
			'</div>' +
			'<canvas class="globe__canvas" id="globe-canvas" role="img" aria-label="کرهٔ سه‌بعدی کشورهای بازی؛ با دو انگشت بزرگ و کوچک می‌شود، بکش تا بچرخد و روی کشور بزن تا هدف را انتخاب کنی"></canvas>' +
			'<div class="globe__radar" id="globe-radar" hidden>' +
			'<div class="globe__radarpad">' +
			'<button type="button" class="globe__arrow is-n" data-radar-move="n" aria-label="رادار را شمال ببر">▲</button>' +
			'<button type="button" class="globe__arrow is-e" data-radar-move="e" aria-label="رادار را شرق ببر">▶</button>' +
			'<button type="button" class="globe__arrow is-s" data-radar-move="s" aria-label="رادار را جنوب ببر">▼</button>' +
			'<button type="button" class="globe__arrow is-w" data-radar-move="w" aria-label="رادار را غرب ببر">◀</button>' +
			'</div>' +
			'</div>' +
			'<div class="globe__radaract" id="globe-radaract" hidden>' +
			'<button type="button" class="globe__radarbtn is-ok" data-radar="ok" aria-label="تأیید و خرید رادار">✓</button>' +
			'<button type="button" class="globe__radarbtn is-no" data-radar="cancel" aria-label="انصراف">✗</button>' +
			'</div>' +
			'<div class="globe__focusbar" id="globe-focusbar" hidden></div>' +
			'<div class="globe__wheel" id="globe-wheel" hidden role="menu" aria-label="کارهای کشور"></div>' +
			'<div class="globe__legend" id="globe-legend"></div>' +
			'<div class="globe__traffic" id="globe-traffic">' +
			'<div class="globe__filters" role="group" aria-label="لایه‌های نقشه">' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="provinces" aria-pressed="true">استان‌ها</button>' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="routes" aria-pressed="true">مسیرها</button>' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="sea" aria-pressed="true">کشتی</button>' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="land" aria-pressed="true">زمینی</button>' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="air" aria-pressed="true">هوایی</button>' +
			'<button type="button" class="globe__chip is-on" data-globe-layer="missiles" aria-pressed="true">موشک</button>' +
			'</div>' +
			'<div class="globe__sat" id="globe-sat"></div>' +
			'</div>' +
			'<div class="globe__ship" id="globe-ship"></div>' +
			'<p class="globe__hint" id="globe-hint" hidden>با دو انگشت بزرگ کن · بکش تا بچرخد · روی کشور بزن تا حلقهٔ کارها باز شود</p>' +
			'</div>'
		);
	}

	function renderMap() {
		panels.map.innerHTML =
			'<div class="screen-head">' +
			'<div><h1>نقشه جهان</h1><p>موشک مراکز کشور را ویران می‌کند و مردم را ناراضی؛ کشور فقط با حملهٔ زمینی و استان‌به‌استان گرفته می‌شود. هر ۳۰ ثانیه یک حمله.</p></div>' +
			'<div class="map-tools"><input class="input" id="map-search" type="search" placeholder="جستجوی کشور یا مالک…" aria-label="جستجوی کشور یا مالک" value="' +
			esc(state.mapQuery) + '"></div>' +
			'</div>' +
			globeCardHtml() +
			'<section class="radar" id="radar-panel"><h2 class="section-head">رادار هشدار زودهنگام</h2><p class="hint">در حال خواندن…</p></section>' +
			'<div class="map-groups" id="map-groups">' + mapGroupsHtml() + '</div>';

		globeMount();

		var search = document.getElementById('map-search');
		search.addEventListener('input', function () {
			state.mapQuery = search.value;
			var groups = document.getElementById('map-groups');
			if (groups) groups.innerHTML = mapGroupsHtml();
		});
	}

	function itemStatLine(item) {
		if (item.kind === 'mine' || item.kind === 'farm') {
			var goods = { gold: 'طلا', oil: 'نفت', diamond: 'الماس', ore: 'سنگ‌آهن', coal: 'زغال‌سنگ', wheat: 'گندم', rice: 'برنج', barley: 'جو' };
			var line = 'تولید روزانه <b>' + fmt.format(item.yieldUnits || 0) + '</b> واحد ' + (goods[item.yieldCommodity] || '') + ' — به انبار مواد اولیه می‌رود';
			if (item.yieldCommodity === 'rice') line += '؛ درآمدش از مصرف مردم است و به جمعیت بستگی دارد';
			return line;
		}
		if (item.kind === 'missile') {
			return 'آسیب هر موشک <b>' + fmt.format(item.damage) + '</b> · رده <b>' + fmt.format(item.tier) + '</b> · سرعت <b>' + fmt.format(item.speedKmPerSec || 0) + '</b> km/s';
		}
		if (item.kind === 'defense') {
			return 'رهگیری <b>' + fmt.format(item.capacity) + '</b> موشک در هر نبرد · رده <b>' + fmt.format(item.tier) + '</b>';
		}
		return 'جذب <b>' + fmt.format(item.armor) + '</b> آسیب قبل از نابودی';
	}

	function shopGridHtml() {
		var items = (state.shop || []).filter(function (item) {
			return item.kind === state.shopKind;
		});
		if (!items.length) {
			return '<div class="empty"><h3>این دسته خالی است</h3><p>دسته دیگری را ببین یا صفحه را تازه کن.</p></div>';
		}
		var inv = inventoryMap();
		var moneyNow = currentMoney();
		return items
			.map(function (item) {
				var qty = state.qty[item.id] || 1;
				var total = item.price * qty;
				var affordable = total <= moneyNow;
				var owned = inv[item.id] || 0;
				return (
					'<article class="item card">' +
					'<div class="item__head"><div><div class="item__name">' + esc(item.nameFa) + '</div>' +
					'<div class="item__en">' + esc(item.name) + '</div></div>' +
					(owned ? '<span class="chip chip--accent">موجود: ' + fmt.format(owned) + '</span>' : '<span class="chip">نداری</span>') +
					'</div>' +
					'<p class="item__stat">' + itemStatLine(item) + '</p>' +
					'<div class="item__foot">' +
					'<div><div class="item__price">' + esc(money(item.price)) + '</div><div class="item__owned">قیمت هر عدد</div></div>' +
					'<div class="stepper" role="group" aria-label="تعداد ' + esc(item.nameFa) + '">' +
					'<button type="button" data-action="qty" data-item="' + esc(item.id) + '" data-delta="-1" aria-label="یکی کمتر"' + (qty <= 1 ? ' disabled' : '') + '>−</button>' +
					'<output data-qty-out="' + esc(item.id) + '">' + fmt.format(qty) + '</output>' +
					'<button type="button" data-action="qty" data-item="' + esc(item.id) + '" data-delta="1" aria-label="یکی بیشتر"' + (qty >= 50 ? ' disabled' : '') + '>+</button>' +
					'</div>' +
					'<button class="btn btn--primary btn--sm" type="button" data-action="buy" data-item="' + esc(item.id) + '" data-affordable="' + (affordable ? '1' : '0') + '"' + (affordable ? '' : ' disabled') + '>' +
					(affordable ? 'خرید ' + fmt.format(qty) + ' عدد · ' + esc(money(total)) : 'پول کافی نیست') +
					'</button>' +
					'</div></article>'
				);
			})
			.join('');
	}

	function renderShop() {
		var kinds = ['mine', 'farm', 'missile', 'defense', 'tank'];
		var html =
			'<div class="screen-head"><div><h1>بازار</h1><p>قیمت‌ها از سرور می‌آید. معدن پول می‌سازد، موشک می‌جنگد، پدافند جلوی موشک را می‌گیرد.</p></div></div>' +
			'<div class="segmented" role="group" aria-label="دسته‌بندی بازار">' +
			kinds
				.map(function (kind) {
					return (
						'<button class="seg" type="button" data-action="kind" data-kind="' + kind + '" aria-pressed="' +
						(state.shopKind === kind ? 'true' : 'false') + '">' + esc(KIND_LABELS[kind]) + '</button>'
					);
				})
				.join('') +
			'</div>' +
			'<p class="hint shop-hint">' + esc(KIND_HINTS[state.shopKind]) + '</p>' +
			'<div class="shop-grid" id="shop-grid">' + shopGridHtml() + '</div>';
		panels.shop.innerHTML = html;
	}

	function battleResultChip(battle) {
		if (battle.captured) return '<span class="chip chip--ok">تصرف شد</span>';
		if (battle.damage > 0) return '<span class="chip chip--warn">آسیب ' + fmt.format(battle.damage) + '</span>';
		return '<span class="chip">دفع کامل</span>';
	}

	function renderBattles(target) {
		var host = target || panels.war;
		var me = state.me;
		var battles = state.battles || [];
		var body = battles.length
			? '<div class="card">' +
				battles
					.map(function (battle) {
						var own = me && battle.attackerId === me.id;
						var country = findCountry(battle.countryId);
						var label = country ? country.nameFa || country.name : battle.countryName;
						var flag = country ? country.flag : '🏳️';
						return (
							'<div class="battle">' +
							'<div class="battle__top"><div class="battle__who"><span aria-hidden="true">' + esc(flag || '🏳️') + '</span>' +
							'<span class="row__name">' + (own ? 'حمله تو به ' : 'حمله به ') + esc(label) + '</span></div>' + battleResultChip(battle) + '</div>' +
							'<div class="battle__meta"><span>' + (own ? 'مدافع: ' + esc(battle.defenderName) : 'مهاجم: ' + esc(battle.attackerName)) + '</span>' +
							'<span>رهگیری ' + fmt.format(battle.intercepted) + '</span>' +
							(battle.radar ? '<span>رادار ' + fmt.format(battle.radar.units) + ' باتری خودکار خرید</span>' : '') +
							'<span>تانک از دست رفته ' + fmt.format(battle.tanksLost) + '</span>' +
							'<span>' + esc(relTime(battle.at)) + '</span></div></div>'
						);
					})
					.join('') +
				'</div>'
			: '<div class="empty"><h3>هنوز نبردی ثبت نشده</h3><p>اولین حمله‌ات را از نقشه شروع کن؛ نتیجه همین‌جا با جزئیات رهگیری می‌آید.</p><button class="btn btn--primary" type="button" data-go="map">رفتن به نقشه</button></div>';

		host.innerHTML = target
			? body
			: '<div class="screen-head"><div><h1>نبردها</h1><p>آخرین ۲۰ نبرد تو، هم حمله‌ها و هم دفاع‌ها.</p></div></div>' + body;
	}

	function renderBoard() {
		var me = state.me;
		var entries = state.board || [];
		var body = entries.length
			? '<div class="card"><div class="board">' +
				entries
					.map(function (entry, index) {
						var isMe = me && entry.id === me.id;
						return (
							'<div class="board__row' + (isMe ? ' board__row--me' : '') + '">' +
							'<div class="board__rank' + (index < 3 ? ' board__rank--top' : '') + '">' + fmt.format(index + 1) + '</div>' +
							'<div><div class="board__name">' + esc(entry.name) + (isMe ? ' (تو)' : '') + '</div>' +
							'<div class="board__sub">' + fmt.format(entry.countries) + ' کشور · ' + fmt.format(entry.attacksWon) + ' نبرد برده</div></div>' +
							'<div class="board__money">' + esc(money(entry.money)) + '</div></div>'
						);
					})
					.join('') +
				'</div></div>'
			: '<div class="empty"><h3>هنوز کسی در جدول نیست</h3><p>اولین بازیکن بازی باش؛ با گوگل وارد شو و یک معدن طلا بخر.</p></div>';

		panels.board.innerHTML =
			'<div class="screen-head"><div><h1>رتبه‌ها</h1><p>۵۰ فرمانده ثروتمند بازی. ثروت شامل خزانه است، نه اموال.</p></div></div>' + body;
	}

	// ---------------------------------------------------------------- state
	var PARTY_TONE = { liberal: 'liberal', conservative: 'conservative', nationalist: 'nationalist', religious: 'religious', technocrat: 'technocrat' };
	var CYBER_LABEL = { sabotage: 'خرابکاری صنعتی', propaganda: 'عملیات روانی', election: 'دخالت انتخاباتی' };
	var BLOC_KIND = { defense: 'دفاعی' };

	function segButton(group, view, label, current) {
		var on = current === view;
		return (
			'<button class="seg" type="button" aria-pressed="' + on +
			'" data-action="seg" data-group="' + group + '" data-view="' + view + '">' + esc(label) + '</button>'
		);
	}

	function badge(text, tone) {
		return '<span class="badge' + (tone ? ' badge--' + tone : '') + '">' + esc(text) + '</span>';
	}

	function barRow(pct, tone) {
		var value = Math.max(0, Math.min(100, Math.round(pct)));
		return '<div class="bar' + (tone ? ' bar--' + tone : '') + '"><span style="width:' + value + '%"></span></div>';
	}

	function seatsBar(parties) {
		var total = 0;
		var cells = '';
		var i;
		for (i = 0; i < parties.length; i++) total += parties[i].seats;
		for (i = 0; i < parties.length; i++) {
			var share = total > 0 ? (parties[i].seats * 100) / total : 0;
			cells +=
				'<span class="seat seat--' + (PARTY_TONE[parties[i].id] || 'other') + '" style="width:' + share.toFixed(2) +
				'%" title="' + esc(parties[i].nameFa + ' — ' + fmt.format(parties[i].seats)) + '"></span>';
		}
		return '<div class="seats" role="img" aria-label="تقسیم کرسی‌های مجلس">' + cells + '</div>';
	}

	function parliamentBody() {
		var p = state.parliament;
		if (!p) return skeletonRows(3);
		var parties = p.parties || [];
		var laws = (p.laws || []).filter(function (law) { return law.status === 'passed'; });
		var catalogue = p.catalogue || [];
		var legend = '';
		for (var i = 0; i < parties.length; i++) {
			legend +=
				'<li class="legend__item"><span class="dot dot--' + (PARTY_TONE[parties[i].id] || 'other') + '"></span>' +
				'<span class="legend__name">' + esc(parties[i].nameFa) + '</span>' +
				'<span class="legend__seats">' + fmt.format(parties[i].seats) + ' کرسی</span></li>';
		}
		var activeList = laws.length
			? '<div class="rows">' + laws.map(function (law) {
					return (
						'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(law.titleFa) + '</div>' +
						'<div class="row__meta">' + fmt.format(law.votesFor) + ' رأی موافق · ' + fmt.format(law.votesAgainst) + ' مخالف</div></div>' +
						badge('در اجرا', 'ok') + '</div>'
					);
				}).join('') + '</div>'
			: '<p class="muted">هنوز قانونی تصویب نشده. یکی از قوانین پایین را به رأی بگذار.</p>';
		var cards = catalogue.map(function (law) {
			var appeal = law.appeal >= 0.3 ? ['محبوب', 'ok'] : law.appeal <= -0.2 ? ['جنجالی', 'warn'] : ['متعادل', null];
			return (
				'<article class="law">' +
				'<div class="law__head"><h3>' + esc(law.titleFa) + '</h3>' + badge(appeal[0], appeal[1]) + '</div>' +
				'<p class="law__desc">' + esc(law.descFa) + '</p>' +
				'<div class="law__foot"><span class="muted">هزینه کارزار ' + money(law.costPct * 20000000) + '</span>' +
				'<button class="btn btn--sm btn--primary" type="button" data-action="law" data-law="' + esc(law.id) + '">به رأی بگذار</button></div>' +
				'</article>'
			);
		}).join('');

		return (
			'<section class="card">' +
			'<div class="card__head"><h2>مجلس ' + esc(p.countryName || '') + '</h2>' + badge(regimeLabel(p.regime), null) + '</div>' +
			seatsBar(parties) +
			'<ul class="legend">' + legend + '</ul>' +
			'<div class="row__meta">رضایت مردم ' + fmt.format(p.happiness) + ' از ۱۰۰ · هر قانون به ۵۱ کرسی نیاز دارد.</div>' +
			'</section>' +
			'<h2 class="section-head">قوانین در اجرا</h2>' + activeList +
			'<h2 class="section-head">روی میز</h2><div class="laws">' + (cards || '<p class="muted">همه قوانین در اجرا هستند.</p>') + '</div>'
		);
	}

	function regimeLabel(regime) {
		var map = { democracy: 'دموکراسی', republic: 'جمهوری', monarchy: 'پادشاهی', theocracy: 'تئوکراسی', 'one-party': 'تک‌حزبی', dictatorship: 'دیکتاتوری', authoritarian: 'اقتدارگرا' };
		return map[regime] || 'حکومت';
	}

	function blocsBody() {
		var data = state.blocs || { blocs: [] };
		var blocs = data.blocs || [];
		var me = state.me;
		var mineId = null;
		for (var i = 0; i < blocs.length; i++) {
			var members = blocs[i].members || [];
			for (var j = 0; j < members.length; j++) if (me && members[j].playerId === me.id) mineId = blocs[i].id;
		}
		var cards = blocs.map(function (bloc) {
			var members = bloc.members || [];
			var isMine = bloc.id === mineId;
			var names = members.map(function (member) { return member.countryName || member.name; }).join(' · ');
			var full = members.length >= 8;
			var action = isMine
				? '<button class="btn btn--sm btn--ghost" type="button" data-action="bloc-leave" data-bloc="' + esc(bloc.id) + '">خروج</button>'
				: '<button class="btn btn--sm btn--primary" type="button" data-action="bloc-join" data-bloc="' + esc(bloc.id) + '"' +
					(mineId || full ? ' disabled' : '') + '>' + (full ? 'پر' : 'پیوستن') + '</button>';
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>' + esc(bloc.nameFa) + '</h3>' +
				badge(fmt.format(members.length) + ' / 8', members.length >= 2 ? 'ok' : 'warn') + '</div>' +
				'<p class="muted">' + esc(names || 'بدون عضو') + (members.length < 2 ? ' · با دو عضو اتحاد کامل می‌شود' : '') + '</p>' +
				'<div class="card__foot">' + (isMine ? badge('اتحاد تو', 'ok') : '') + action + '</div>' +
				'</article>'
			);
		}).join('');
		return (
			'<section class="card">' +
			'<div class="card__head"><h2>اتحاد تازه</h2>' + badge('حداکثر ۸ عضو', null) + '</div>' +
			'<p class="muted">تأسیس ۴۰ میلیون دلار. اتحاد از دو عضو معنا پیدا می‌کند و سقفش هشت کشور است.</p>' +
			'<div class="form-row"><input class="input" id="bloc-name" maxlength="40" placeholder="نام اتحاد، مثلاً اتحاد خلیج" aria-label="نام اتحاد" /></div>' +
			'<button class="btn btn--primary btn--block" type="button" data-action="bloc-create">تأسیس اتحاد</button>' +
			'</section>' +
			'<section class="card">' +
			'<div class="card__head"><h2>قانون اتحاد</h2></div>' +
			'<ul class="terms">' +
			'<li>پیوستن: اعتماد ۸۰ با هر عضو فعلی.</li>' +
			'<li>پدافند اعضا موشکی را که بر فراز خاکشان از هدفِ هم‌اتحاد بگذرد مهار می‌کند.</li>' +
			'<li>به هر عضو حمله شود، بقیه ۵۰٪ موشک‌های انبارشان را به مهاجم می‌زنند.</li>' +
			'<li>حملهٔ زمینی به عضو: اعضا تانک کمکی می‌فرستند.</li>' +
			'<li>حمله به هم‌اتحاد: اخراج فوری و ۵۰ اعتماد از دست می‌رود.</li>' +
			'<li>هر ۲۴ ساعت که اتحاد بماند، اعتماد اعضا ۱۰ بالا می‌رود.</li>' +
			'</ul>' +
			'</section>' +
			'<h2 class="section-head">اتحادهای جهان</h2>' +
			(cards ? '<div class="cards">' + cards + '</div>' : '<div class="empty"><h3>هنوز اتحادی نیست</h3><p>اولین اتحاد را بساز؛ از دو تا هشت کشور در آن جا می‌شوند.</p></div>')
		);
	}

	function demandBody() {
		var data = state.demands || { demands: [], demandsToMe: [], tributes: [] };
		var priceLine = function (terms) {
			var bits = [];
			if ((terms.moneyPerDay || 0) > 0) bits.push(money(terms.moneyPerDay) + ' پول');
			if ((terms.oilPerDay || 0) > 0) bits.push(fmt.format(terms.oilPerDay) + ' نفت');
			return bits.join(' + ') + ' در روز، ' + fmt.format(terms.days || 0) + ' روز';
		};
		var incoming = (demandsToMe || []).map(function (demand) {
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>باج‌خواهی از ' + esc(demand.fromName) + '</h3>' + badge('تهدید حمله', 'warn') + '</div>' +
				'<p class="muted">' + esc(priceLine(demand.terms || {})) + ' — یا جنگ.</p>' +
				'<div class="form-row form-row--split">' +
				'<button class="btn btn--primary" type="button" data-action="demand-pay" data-demand="' + esc(demand.id) + '">می‌پردازم</button>' +
				'<button class="btn btn--ghost" type="button" data-action="demand-refuse" data-demand="' + esc(demand.id) + '">رد می‌کنم</button>' +
				'</div></article>'
			);
		}).join('');
		var outgoing = (data.demands || []).map(function (demand) {
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">به ' + esc(demand.toName) + '</div>' +
				'<div class="row__meta">' + esc(priceLine(demand.terms || {})) + '</div></div>' +
				badge(demandStatus(demand.status), demand.status === 'paid' ? 'ok' : demand.status === 'demanded' ? 'warn' : null) + '</div>'
			);
		}).join('');
		var tributes = (data.tributes || []).map(function (row) {
			var me = state.me;
			var paying = me && row.payerId === me.id;
			var what = row.commodityId ? fmt.format(row.perDay) + ' ' + (row.commodityId === 'oil' ? 'نفت' : row.commodityId) : money(row.perDay);
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + (paying ? 'باج می‌پردازی' : 'باج می‌گیری') + '</div>' +
				'<div class="row__meta">' + what + ' در روز · ' + fmt.format(row.remainingDays) + ' روز مانده</div></div></div>'
			);
		}).join('');
		var enemies = (state.countries || []).filter(function (c) {
			return c.ownerId && (!state.me || c.ownerId !== state.me.id);
		});
		var options = enemies.map(function (c) {
			return '<option value="' + esc(c.ownerId) + '">' + esc(countryLabel(c)) + '</option>';
		}).join('');
		var form = state.demandForm || {};
		return (
			'<section class="card">' +
			'<div class="card__head"><h2>باج‌خواهی</h2></div>' +
			'<p class="muted">به طرف مقابل بگو روزی چقدر پول یا نفت بدهد، وگرنه به او حمله می‌کنی. اگر بپذیرد، روزانه پرداخت می‌شود؛ اگر رد کند، جنگ رسمی شروع می‌شود و غافلگیری در کار نیست.</p>' +
			'<label class="label" for="demand-target">طرف مقابل</label>' +
			'<select class="input" id="demand-target" data-demand-field="target">' +
			'<option value="">انتخاب کن…</option>' + options + '</select>' +
			'<div class="form-row form-row--split">' +
			'<label class="field"><span class="label">پول در روز</span><input class="input" type="number" min="0" step="1000000" value="' + (form.moneyPerDay || 0) + '" data-demand-field="moneyPerDay" /></label>' +
			'<label class="field"><span class="label">نفت در روز</span><input class="input" type="number" min="0" step="10" value="' + (form.oilPerDay || 0) + '" data-demand-field="oilPerDay" /></label>' +
			'</div>' +
			'<label class="field"><span class="label">چند روز؟</span><input class="input" type="number" min="1" max="30" value="' + (form.days || 7) + '" data-demand-field="days" /></label>' +
			'<button class="btn btn--primary btn--block" type="button" data-action="demand-send">باج را اعلام کن</button>' +
			'</section>' +
			'<h2 class="section-head">باج‌خواهی‌های رسیده</h2>' + (incoming || '<p class="muted">کسی از تو باج نخواسته.</p>') +
			'<h2 class="section-head">باج‌خواهی‌های من</h2>' + (outgoing ? '<div class="rows">' + outgoing + '</div>' : '<p class="muted">هنوز از کسی باج نخواسته‌ای.</p>') +
			'<h2 class="section-head">باج‌های در جریان</h2>' + (tributes ? '<div class="rows">' + tributes + '</div>' : '<p class="muted">باجی در جریان نیست.</p>') +
			(tributes ? '<button class="btn btn--block" type="button" data-action="tributes-collect">باج امروز را وصول کن</button>' : '')
		);
	}

	function demandStatus(status) {
		var map = { demanded: 'منتظر پاسخ', paid: 'پذیرفت و می‌پردازد', refused: 'رد کرد — جنگ', expired: 'منقضی' };
		return map[status] || status;
	}

	function offerStatus(status) {
		var map = { offered: 'در انتظار', accepted: 'پذیرفته شد', rejected: 'رد شد', expired: 'منقضی' };
		return map[status] || status;
	}

	function cyberBody() {
		var ops = state.cyberOps || [];
		var targets = (state.countries || []).filter(function (c) {
			return c.ownerId && (!state.me || c.ownerId !== state.me.id);
		});
		var options = targets.map(function (c) {
			return '<option value="' + esc(c.id) + '"' + (state.cyber.target === c.id ? ' selected' : '') + '>' + esc(countryLabel(c)) + '</option>';
		}).join('');
		var result = state.cyber.result;
		var resultCard = result
			? '<section class="card card--glow"><div class="card__head"><h3>گزارش عملیات</h3>' +
				badge(result.success ? 'موفق' : 'نافرجام', result.success ? 'ok' : null) + '</div>' +
				'<p>' + esc(result.effectFa || '') + '</p>' +
				(result.exposed ? '<p class="warn-text">ردِ عملیات پیدا شد؛ اعتبار جهانی‌ات آسیب دید.</p>' : '') + '</section>'
			: '';
		var cards = ops.map(function (op) {
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>' + esc(op.titleFa) + '</h3>' + badge('احتمال موفقیت ' + Math.round((op.chance || 0) * 100) + '٪', null) + '</div>' +
				'<div class="card__foot"><span class="muted">' + money(op.cost) + '</span>' +
				'<button class="btn btn--sm btn--danger" type="button" data-action="cyber-run" data-kind="' + esc(op.id) + '"' +
				(!state.cyber.target ? ' disabled' : '') + '>اجرا</button></div>' +
				'</article>'
			);
		}).join('');
		return (
			'<section class="card">' +
			'<div class="card__head"><h2>فرمان سایبری</h2></div>' +
			'<p class="muted">پیش‌نیاز: پژوهش جنگ سایبری. هر عملیات پول می‌خواهد و دو روز تا عملیات بعدی فاصله است.</p>' +
			'<label class="label" for="cyber-target">هدف</label>' +
			'<select class="input" id="cyber-target" data-cyber-field="target">' +
			'<option value="">انتخاب کن…</option>' + options + '</select>' +
			'</section>' +
			resultCard +
			'<h2 class="section-head">عملیات‌ها</h2>' +
			(cards ? '<div class="cards">' + cards + '</div>' : '<p class="muted">فهرست عملیات در دسترس نیست.</p>')
		);
	}

	function stateBody() {
		if (state.govTab === 'blocs') return blocsBody();
		if (state.govTab === 'demands') return demandBody();
		if (state.govTab === 'cyber') return cyberBody();
		return parliamentBody();
	}

	function renderState() {
		var seg =
			'<div class="segmented" role="tablist" aria-label="بخش دولت">' +
			segButton('gov', 'parliament', 'مجلس', state.govTab) +
			segButton('gov', 'blocs', 'اتحاد', state.govTab) +
			segButton('gov', 'demands', 'باج', state.govTab) +
			segButton('gov', 'cyber', 'سایبر', state.govTab) +
			'</div>';
		panels.state.innerHTML =
			'<div class="screen-head"><div><h1>دولت</h1><p>مجلس، اتحاد، باج‌خواهی و جنگ سایبری.</p></div></div>' + seg + stateBody();
	}

	// ------------------------------------------------------------- industry
	var BUILDABLE = ['missile_1', 'missile_2', 'missile_3', 'defense_2', 'tank_1'];

	function marketData() {
		return state.market && state.market.commodities ? state.market : null;
	}

	function tradeSelected() {
		var data = marketData();
		if (!data) return null;
		var list = data.commodities || [];
		for (var i = 0; i < list.length; i++) if (list[i].id === state.tradeSel) return list[i];
		return list[0] || null;
	}

	function modeById(id) {
		var modes = (marketData() && marketData().modes) || [];
		for (var i = 0; i < modes.length; i++) if (modes[i].id === id) return modes[i];
		return modes[0] || null;
	}

	function requestRow(request) {
		var selling = request.side === 'sell';
		var allowed = request.modes && request.modes.length ? request.modes : [request.mode];
		var options = request.options && request.options.length
			? request.options
			: allowed.map(function (id) { return { id: id, nameFa: modeLabel(id), ok: true, reasonFa: null, freight: 0 }; });
		var usable = options.filter(function (option) { return option.ok; });
		var blocked = options.filter(function (option) { return !option.ok; });
		var modes = usable.map(function (option) {
			return '<option value="' + esc(option.id) + '">' + esc(option.nameFa) +
				(option.freight ? ' · کرایه ' + money(option.freight) : '') + '</option>';
		}).join('');
		var noRoute = usable.length
			? ''
			: '<div class="request__blocked">با راه‌هایی که درخواست‌دهنده گفته نمی‌شود این بار را رساند: ' +
				esc(blocked.map(function (option) { return option.nameFa + ' — ' + (option.reasonFa || 'مسیر نیست'); }).join('؛ ')) + '</div>';
		return (
			'<div class="request">' +
			'<div class="request__head">' +
			'<span class="badge badge--' + (selling ? 'ok' : 'warn') + '">' + (selling ? 'فروش' : 'خرید') + '</span>' +
			'<span class="request__name">' + esc(request.commodityFa) + '</span>' +
			'<span class="request__price">' + money(request.price) + '</span>' +
			'</div>' +
			'<div class="request__meta">' + fmt.format(request.remaining) + ' واحد · ' +
			esc(request.playerName) + ' · ' + esc(request.countryFa) + '</div>' +
			noRoute +
			'<div class="request__act">' +
			'<input class="input input--qty" type="number" min="1" max="' + request.remaining + '" value="' + request.remaining +
			'" aria-label="تعداد قبولی از درخواست ' + esc(request.commodityFa) + '" data-accept-qty="' + esc(request.id) + '"' +
			(usable.length ? '' : ' disabled') + ' />' +
			(usable.length
				? '<select class="input input--mode" aria-label="روش حمل" data-accept-mode="' + esc(request.id) + '">' + modes + '</select>'
				: '') +
			'<button class="btn btn--sm btn--primary" type="button" data-action="order-accept" data-request="' + esc(request.id) + '"' +
			(usable.length ? '' : ' disabled') + '>قبول</button>' +
			'</div></div>'
		);
	}

	function exchangeForm(quote) {
		var side = state.tradeSide === 'sell' ? 'sell' : 'buy';
		var data = marketData();
		var picked = state.tradeModes && state.tradeModes.length ? state.tradeModes : null;
		var defaultPrice = quote.lastPrice || quote.worldPrice;
		var modes = (data.modes || []).map(function (item) {
			var on = !picked || picked.indexOf(item.id) >= 0;
			return (
				'<label class="mode-pick' + (on ? ' mode-pick--on' : '') + '">' +
				'<input type="checkbox" value="' + esc(item.id) + '" data-order-mode="' + esc(item.id) + '"' + (on ? ' checked' : '') + ' />' +
				'<span class="mode-pick__body"><b>' + esc(item.nameFa) + '</b>' +
				'<small>' + fmt.format(item.capacity) + ' واحد در سفر · ' + fmt.format(item.hours) + ' ساعت مسیر</small>' +
				'<small>کرایه ' + fmt.format(item.freightPct) + '٪ + ' + fmt.format(item.freightFarPct) + '٪ هر ۱۰٬۰۰۰ کیلومتر</small></span></label>'
			);
		}).join('');
		var hint = side === 'sell'
			? 'کالا همین حالا از انبارت جدا می‌شود و تا وقتی کسی قبول کند همان‌جا می‌ماند. کرایهٔ حمل از پول فروش کم می‌شود.'
			: 'پول همین حالا از خزانه‌ات امانت می‌شود و تا رسیدن محموله به فروشنده پرداخت نمی‌شود.';
		return (
			'<div class="exchange__form">' +
			'<div class="segmented" role="group" aria-label="سمت سفارش">' +
			'<button class="seg' + (side === 'buy' ? ' seg--on' : '') + '" type="button" data-action="trade-side" data-side="buy">خرید</button>' +
			'<button class="seg' + (side === 'sell' ? ' seg--on' : '') + '" type="button" data-action="trade-side" data-side="sell">فروش</button>' +
			'</div>' +
			'<div class="form-row">' +
			'<label class="field"><span>تعداد</span><input class="input" id="order-qty" type="number" min="1" max="' + fmt.format(data.quantities ? data.quantities.max : 10000) + '" value="100" /></label>' +
			'<label class="field"><span>قیمت هر واحد</span><input class="input" id="order-price" type="number" min="1" value="' + defaultPrice + '" /></label>' +
			'</div>' +
			'<div class="mode-picks" role="group" aria-label="روش‌های حمل مجاز"><span class="mode-picks__label">طرف مقابل از کدام راه بفرستد؟ (چند گزینه هم می‌شود)</span>' +
			modes + '</div>' +
			'<button class="btn btn--primary" type="button" data-action="order-submit" data-side="' + side + '">' +
			(side === 'buy' ? 'ثبت سفارش خرید' : 'ثبت سفارش فروش') + '</button>' +
			'<p class="muted">' + hint + '</p>' +
			'</div>'
		);
	}

	function exchangePanel(quote) {
		var modeList = (marketData().modes || []).map(function (mode) {
			return esc(mode.nameFa) + ' ' + fmt.format(mode.freightPct) + '٪ + ' + fmt.format(mode.freightFarPct) + '٪ هر ۱۰٬۰۰۰ کیلومتر';
		});
		return (
			'<section class="card exchange" id="exchange-panel">' +
			'<div class="card__head"><h2>درخواست تازه · ' + esc(quote.nameFa) + '</h2>' +
			badge('نرخ جهانی ' + money(quote.worldPrice), null) + '</div>' +
			'<div class="book__spread">آخرین معامله ' + (quote.lastPrice ? money(quote.lastPrice) : '—') +
			' · تولید روزانهٔ تو ' + fmt.format(Math.round(quote.production || 0)) +
			' · انبار ' + fmt.format(quote.holding || 0) + '</div>' +
			exchangeForm(quote) +
			'</section>' +
			'<p class="muted">کرایه بر اساس ارزش بار و طول مسیر حساب می‌شود؛ ' + modeList.join(' · ') + '</p>'
		);
	}

	function myOrdersBody() {
		var data = marketData();
		var orders = (data && data.orders) || [];
		if (!orders.length) return '<p class="muted">سفارش بازی نداری.</p>';
		var rows = orders.map(function (order) {
			var left = order.remaining;
			return (
				'<div class="row">' +
				'<div class="row__main"><div class="row__title">' + (order.side === 'buy' ? 'خرید ' : 'فروش ') +
				esc(order.commodityFa) + ' · ' + fmt.format(left) + ' از ' + fmt.format(order.quantity) + '</div>' +
				'<div class="row__meta">' + money(order.price) + ' هر واحد' +
				(order.side === 'buy' ? ' · امانت ' + money(order.escrow) : '') +
				' · حمل ' + esc((order.modes && order.modes.length ? order.modes : [order.mode]).map(modeLabel).join(' یا ')) +
				'</div></div>' +
				'<button class="btn btn--sm btn--ghost" type="button" data-action="order-cancel" data-order="' + esc(order.id) + '">لغو</button>' +
				'</div>'
			);
		}).join('');
		return '<div class="rows">' + rows + '</div>';
	}

	function modeLabel(id) {
		var mode = modeById(id);
		return mode ? mode.nameFa : id;
	}

	function tradeRows(list, showCounterparty) {
		if (!list || !list.length) return '<p class="muted">معامله‌ای ثبت نشده.</p>';
		return (
			'<div class="rows">' +
			list.map(function (trade) {
				var status = trade.status === 'arrived' ? badge('رسید', 'ok') : badge('در راه', null);
				var mine = trade.side === 'buy' ? 'خرید' : trade.side === 'sell' ? 'فروش' : '';
				return (
					'<div class="row">' +
					'<div class="row__main"><div class="row__title">' + esc(trade.commodityFa) + ' · ' + fmt.format(trade.quantity) +
					' × ' + money(trade.unitPrice) + (mine ? ' · ' + mine : '') + '</div>' +
					'<div class="row__meta">' + money(trade.total) +
					(showCounterparty ? ' · با ' + esc(trade.counterparty) : '') +
					' · مسیر ' + esc(countryNameOf(trade.from)) + ' → ' + esc(countryNameOf(trade.to)) +
					' · کرایه ' + money(trade.freight) + '</div></div>' + status + '</div>'
				);
			}).join('') +
			'</div>'
		);
	}

	function marketBody() {
		var data = marketData();
		if (!data) return skeletonRows(3);
		var list = data.commodities || [];
		var me = state.me;
		var sel = tradeSelected();
		var requests = data.requests || [];
		var byCommodity = {};
		requests.forEach(function (request) {
			var bucket = byCommodity[request.commodityId] || (byCommodity[request.commodityId] = { buy: 0, sell: 0 });
			bucket[request.side] += 1;
		});
		var cards = list.map(function (row) {
			var change = row.changePct || 0;
			var trend = change > 0.4 ? 'up' : change < -0.4 ? 'down' : 'flat';
			var active = sel && sel.id === row.id ? ' commodity--on' : '';
			var counts = byCommodity[row.id] || { buy: 0, sell: 0 };
			return (
				'<article class="commodity' + active + '" data-action="trade-select" data-commodity="' + esc(row.id) + '" role="button" tabindex="0">' +
				'<div class="commodity__head"><div><div class="commodity__name">' + esc(row.nameFa) + '</div>' +
				'<div class="commodity__meta">تولید تو ' + fmt.format(Math.round(row.production || 0)) + ' · انبار ' + fmt.format(row.holding || 0) + '</div></div>' +
				'<div class="commodity__price"><span class="price">' + money(row.worldPrice) + '</span>' +
				'<span class="trend trend--' + trend + '">' + (change > 0 ? '+' : '') + fmt.format(change) + '٪</span></div></div>' +
				'<div class="commodity__book">' +
				'<span>آخرین معامله <b>' + (row.lastPrice ? money(row.lastPrice) : '—') + '</b></span>' +
				'<span>درخواست خرید <b>' + fmt.format(counts.buy) + '</b></span>' +
				'<span>درخواست فروش <b>' + fmt.format(counts.sell) + '</b></span>' +
				'</div></article>'
			);
		}).join('');
		var exportLine = me
			? '<div class="callout"><span>ارزش صادرات روزانه زمین‌های تو</span><strong>' + money(me.exportPerDay || 0) + '</strong></div>'
			: '';
		var wallet =
			'<div class="exchange__wallet">' +
			'<div><span class="muted">خزانه</span><strong>' + money(data.money) + '</strong></div>' +
			'<div><span class="muted">امانت در درخواست‌ها</span><strong>' + money(data.escrow) + '</strong></div>' +
			'<div><span class="muted">درخواست باز من</span><strong>' + fmt.format((data.orders || []).length) + ' از ' + fmt.format(data.ordersMax) + '</strong></div>' +
			'</div>';
		return (
			exportLine +
			wallet +
			'<h2 class="section-head">بورس کالا</h2>' +
			'<p class="muted">معامله فقط وقتی انجام می‌شود که دو طرف داشته باشد: درخواست خرید یا فروش می‌گذاری و کسی از بازیکن‌ها آن را قبول می‌کند؛ با قبول شدن، محموله خودش راه می‌افتد و پول تا رسیدن بار امانت می‌ماند.</p>' +
			(list.length ? '<div class="commodities">' + cards + '</div>' : '<div class="empty"><h3>بازار بسته است</h3><p>یک‌بار دیگر تلاش کن.</p></div>') +
			(sel ? exchangePanel(sel) : '') +
			'<h2 class="section-head">درخواست‌های باز بازار</h2>' +
			(requests.length ? '<div class="requests">' + requests.map(requestRow).join('') + '</div>' : '<p class="muted">درخواستی از بازیکن‌های دیگر روی میز نیست.</p>') +
			'<h2 class="section-head">درخواست‌های من</h2>' + myOrdersBody() +
			'<h2 class="section-head">معامله‌های من</h2>' + tradeRows(data.trades, true) +
			'<h2 class="section-head">دفتر معاملات جهان</h2>' + tradeRows(data.tape, false)
		);
	}

	function catalogueCard(types, full, poor) {
		var purse = (state.me && state.me.money) || 0;
		var list = types || [];
		var rows = list.map(function (type) {
			var eats = (type.inputs || []).map(function (input) {
				return esc(input.nameFa) + ' ' + fmt.format(input.units);
			}).join(' + ');
			var price = Number(type.price) || 0;
			var canPay = purse >= price;
			return (
				'<div class="row row--tight">' +
				'<div class="row__main">' +
				'<div class="row__title"><span class="row__name">' + esc(type.nameFa) + '</span>' +
				(!canPay ? badge('پولش نیست', 'warn') : '') + '</div>' +
				'<div class="row__meta"><span class="num">' + eats + ' → ' + esc(type.output.nameFa) + ' ' + fmt.format(type.output.units) + '</span></div>' +
				'<div class="row__meta"><span>' + esc(type.summaryFa) + ' · تا ' + fmt.format(type.maxBatchesPerDay) + ' بسته در روز</span></div>' +
				'</div>' +
				'<div class="row__end">' +
				'<div class="price">' +
				'<span class="price__num num">' + esc(money(price)) + '</span>' +
				'<span class="price__hint">' + (canPay ? 'قابل ساخت' : 'کم دارد ' + esc(money(price - purse))) + '</span>' +
				'</div>' +
				'<button class="btn btn--primary btn--sm" type="button" data-action="factory-build" data-type="' + esc(type.id) + '"' +
				(full || !canPay ? ' disabled' : '') + ' aria-label="' + esc('ساخت ' + type.nameFa + ' با ' + money(price)) + '">بساز</button>' +
				'</div>' +
				'</div>'
			);
		}).join('');
		var cheapest = list.reduce(function (min, type) {
			var price = Number(type.price) || 0;
			return min && min <= price ? min : price;
		}, 0);
		var affordable = list.filter(function (type) { return purse >= (Number(type.price) || 0); }).length;
		return (
			'<section class="card">' +
			'<div class="card__head"><h2>فهرست کارخانه‌ها</h2>' +
			badge(fmt.format(affordable) + ' از ' + fmt.format(list.length) + ' قابل ساخت', affordable ? 'ok' : null) + '</div>' +
			'<p class="muted">قیمت هر نوع از دستورش می‌آید: هر مادهٔ اولیهٔ بیشتر و هر بستهٔ روزانهٔ بیشتر، گران‌ترش می‌کند. ارزان‌ترین ' + esc(money(cheapest)) + ' است. کارخانه در نقطه‌ای تصادفی از خاک کشورت بالا می‌آید.</p>' +
			(rows ? '<div class="factory-list">' + rows + '</div>' : '<p class="muted">فهرست کارخانه‌ها در دسترس نیست.</p>') +
			'</section>'
		);
	}

	function linesBody() {
		var lines = state.lines || [];
		var sheet = state.factories || { price: 0, max: 0, count: 0, standing: 0, sites: [] };
		var sites = sheet.sites || [];
		var purse = (state.me && state.me.money) || 0;
		var full = sheet.count >= sheet.max;
		var types = state.factoryTypes || [];
		var typeOptions = types.map(function (type) {
			return '<option value="' + esc(type.id) + '" data-price="' + (Number(type.price) || 0) + '">' +
				esc(type.nameFa) + ' — ' + esc(money(type.price)) + '</option>';
		}).join('');
		var firstPrice = types.length ? Number(types[0].price) || 0 : 0;
		var poor = purse < firstPrice;
		var build = full
			? '<p class="muted">سقف ' + fmt.format(sheet.max) + ' کارخانه پر است.</p>'
			: '<div class="form-row">' +
				(typeOptions ? '<select class="input" id="factory-type" aria-label="نوع کارخانه">' + typeOptions + '</select>' : '') +
				'<div class="price"><span class="price__num num" id="factory-price">' + esc(money(firstPrice)) + '</span>' +
				'<span class="price__hint">قیمت نوع انتخاب‌شده</span></div>' +
				'<button class="btn btn--primary" type="button" data-action="factory-build"' + (purse < firstPrice ? ' disabled' : '') + '>بساز</button>' +
				'</div>' +
				(poor ? '<p class="muted">خزانه برای ارزان‌ترین کارخانه هم کم است؛ درآمد روزانه‌ات را جمع کن.</p>' : '');
		var siteRows = sites.map(function (site) {
			var down = site.destroyed || site.health <= 0;
			return (
				'<div class="row row--tight">' +
				'<div class="row__main"><div class="row__title">' + esc(site.nameFa) + '</div>' +
				'<div class="row__meta">' + esc(site.provinceFa) + '</div></div>' +
				'<div class="row__end">' + (down ? badge('ویران', 'danger') : badge('سالم ' + fmt.format(Math.round(site.health)) + '٪', 'ok')) + '</div>' +
				'</div>'
			);
		}).join('');
		var factoryCard =
			'<section class="card">' +
			'<div class="card__head"><h2>کارخانه‌های کشور</h2>' +
			badge(fmt.format(sheet.standing) + ' / ' + fmt.format(sheet.count) + ' سالم', sheet.standing > 0 ? 'ok' : 'danger') +
			'</div>' +
			'<p class="muted">هر کارخانه یک مرکز مهم روی نقشه است: درآمد روزانه می‌دهد، هدف موشک دشمن است و خطوط تولید فقط با کارخانهٔ سالم کار می‌کنند. کارخانهٔ تازه در نقطه‌ای تصادفی از خاک کشورت ساخته می‌شود.</p>' +
			build +
			(siteRows ? '<div class="factory-list">' + siteRows + '</div>' : '<p class="muted">هنوز کارخانه‌ای نساخته‌ای.</p>') +
			'</section>';

		var items = (state.shop || []).filter(function (item) { return BUILDABLE.indexOf(item.id) >= 0; });
		var options = items.map(function (item) { return '<option value="' + esc(item.id) + '">' + esc(item.nameFa) + '</option>'; }).join('');
		var cards = lines.map(function (line) {
			var needs = (line.inputs || []).map(function (input) {
				var short = input.have < input.units;
				return badge(input.nameFa + ' ' + fmt.format(Math.floor(input.have)) + '/' + fmt.format(input.units), short ? 'danger' : 'ok');
			}).join('');
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>' + esc(line.nameFa) + '</h3>' + badge('روزی ' + fmt.format(line.ratePerDay), null) + '</div>' +
				barRow(line.progressPct) +
				'<div class="row__meta">پیشرفت واحد بعدی ' + fmt.format(line.progressPct) + '٪ · هزینه هر واحد ' + money(line.unitCost) + '</div>' +
				(needs ? '<div class="line-needs">' + needs + '</div>' : '') +
				'</article>'
			);
		}).join('');
		return (
			factoryCard +
			factoriesHtml() +
			'<section class="card">' +
			'<div class="card__head"><h2>خط تولید تازه</h2></div>' +
			'<p class="muted">خط تولید، پول و مواد انبار را در طول روز به جنگ‌افزار تبدیل می‌کند. حداکثر ۶ خط.</p>' +
			'<div class="form-row">' +
			'<select class="input" id="line-item" aria-label="محصول خط تولید">' + options + '</select>' +
			'<button class="btn btn--primary" type="button" data-action="line-build">ساخت خط</button>' +
			'</div>' +
			'</section>' +
			'<h2 class="section-head">خطوط تو</h2>' +
			(cards ? '<div class="cards">' + cards + '</div>' : '<p class="muted">هنوز خطی نساخته‌ای.</p>')
		);
	}

	function techsBody() {
		var techs = state.techs || [];
		var cards = techs.map(function (tech) {
			var running = tech.progressPct > 0 && !tech.completed;
			var action = tech.completed
				? badge('تکمیل شد', 'ok')
				: running
					? '<span class="muted">در جریان</span>'
					: '<button class="btn btn--sm btn--primary" type="button" data-action="research" data-tech="' + esc(tech.id) + '">شروع</button>';
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>' + esc(tech.nameFa) + '</h3>' + action + '</div>' +
				'<p class="muted">' + esc(tech.descFa) + '</p>' +
				barRow(tech.progressPct, tech.completed ? 'ok' : '') +
				'<div class="row__meta">' + fmt.format(tech.progressPct) + '٪ · هزینه کل ' + money(tech.cost) + '</div>' +
				'</article>'
			);
		}).join('');
		return (
			'<h2 class="section-head">درخت پژوهش</h2>' +
			(cards ? '<div class="cards">' + cards + '</div>' : '<p class="muted">فهرست پژوهش در دسترس نیست.</p>') +
			'<p class="muted">هر پژوهش روزی ۲۵ میلیون دلار هزینه دارد و در چهار روز تمام می‌شود.</p>'
		);
	}

	function industryBody() {
		if (state.indTab === 'lines') return linesBody();
		if (state.indTab === 'research') return techsBody();
		return marketBody();
	}

	function renderIndustry() {
		var seg =
			'<div class="segmented" role="tablist" aria-label="بخش صنعت">' +
			segButton('ind', 'market', 'بازار جهانی', state.indTab) +
			segButton('ind', 'lines', 'کارخانه‌ها', state.indTab) +
			segButton('ind', 'research', 'پژوهش', state.indTab) +
			'</div>';
		panels.industry.innerHTML =
			'<div class="screen-head"><div><h1>صنعت</h1><p>کارخانه، خط تولید، بازار کالا و پژوهش نظامی.</p></div></div>' + seg + industryBody();
	}

	// ------------------------------------------------------------ diplomacy
	function pickField(object, names) {
		for (var i = 0; i < names.length; i++) if (object && object[names[i]] !== undefined && object[names[i]] !== null) return object[names[i]];
		return undefined;
	}

	function countryById(id) {
		var list = state.countries || [];
		for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
		return null;
	}

	function countryNameOf(id) {
		var country = countryById(id);
		return country ? countryLabel(country) : id || '—';
	}

	function diplomacyBody() {
		var data = state.diplomacy;
		if (!data) return skeletonRows(3);
		var wars = (data.warWith || []).map(function (id) {
			return '<span class="chip chip--danger">' + esc(countryNameOf(id)) + '</span>';
		}).join('');
		var relations = (data.relations || []).slice(0, 12).map(function (row) {
			var trust = Math.round(row.trust || 0);
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(countryNameOf(row.subject_id)) + '</div>' +
				'<div class="row__meta">' + (row.at_war ? 'در جنگ' : 'آتش‌بس') + ' · اعتماد ' + fmt.format(trust) + '</div>' +
				barRow(((trust + 100) / 250) * 100, trust >= 20 ? 'ok' : trust <= -20 ? 'danger' : '') + '</div></div>'
			);
		}).join('');
		var treaties = (data.treaties || []).map(function (row) {
			var partner = row.a_id === data.country ? row.b_id : row.a_id;
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(TREATY_LABEL[row.kind] || row.kind) + ' با ' + esc(countryNameOf(partner)) + '</div>' +
				'<div class="row__meta">' + (row.status === 'active' ? 'در اجرا' : 'شکسته') + '</div></div>' +
				(row.status === 'active' ? '<button class="btn btn--sm btn--ghost" type="button" data-action="treaty-break" data-treaty="' + esc(row.id) + '">شکستن</button>' : '') +
				'</div>'
			);
		}).join('');
		var sanctions = (data.sanctionsOnUs || []).map(function (row) {
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(countryNameOf(row.imposed_by)) + '</div>' +
				'<div class="row__meta">سطح ' + fmt.format(row.severity) + ' · ' + esc(row.reason) + '</div></div>' +
				badge('فعال', 'danger') + '</div>'
			);
		}).join('');
		var resolutions = (data.resolutions || []).slice(0, 6).map(function (row) {
			return (
				'<article class="card card--compact">' +
				'<div class="card__head"><h3>' + esc(row.title_fa) + '</h3>' + badge(RESOLUTION_LABEL[row.kind] || row.kind, null) + '</div>' +
				'<p class="muted">' + esc(row.body_fa) + '</p>' +
				'<div class="row__meta">موافق ' + fmt.format(row.votes_for) + ' · مخالف ' + fmt.format(row.votes_against) + ' · وتو ' + fmt.format(row.vetoes) + '</div>' +
				(row.status === 'voting'
					? '<div class="vote-row">' +
						'<button class="btn btn--sm btn--primary" type="button" data-action="resolution-vote" data-resolution="' + esc(row.id) + '" data-vote="for">موافق</button>' +
						'<button class="btn btn--sm btn--ghost" type="button" data-action="resolution-vote" data-resolution="' + esc(row.id) + '" data-vote="against">مخالف</button>' +
						'<button class="btn btn--sm btn--ghost" type="button" data-action="resolution-vote" data-resolution="' + esc(row.id) + '" data-vote="abstain">ممتنع</button>' +
						'<button class="btn btn--sm btn--danger" type="button" data-action="resolution-vote" data-resolution="' + esc(row.id) + '" data-vote="veto">وتو</button>' +
						'</div>'
					: badge(RESOLUTION_STATUS[row.status] || row.status, row.status === 'passed' ? 'ok' : null)) +
				'</article>'
			);
		}).join('');
		var networks = (data.networks || []).map(function (row) {
			var target = pickField(row, ['countryId', 'country_id', 'targetId']);
			var level = pickField(row, ['level', 'strength']) || 1;
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">شبکه در ' + esc(countryNameOf(target)) + '</div>' +
				'<div class="row__meta">سطح ' + fmt.format(level) + (pickField(row, ['aware', 'exposed']) ? ' · لو رفته' : ' · پنهان') + '</div></div></div>'
			);
		}).join('');
		var enemies = (state.countries || []).filter(function (c) { return !state.me || c.ownerId !== state.me.id; });
		var options = enemies.map(function (c) {
			return '<option value="' + esc(c.id) + '">' + esc(countryLabel(c)) + '</option>';
		}).join('');
		var treatyOptions = TREATY_ORDER.map(function (kind) {
			return '<option value="' + kind + '">' + TREATY_LABEL[kind] + '</option>';
		}).join('');
		return (
			'<section class="card"><div class="card__head"><h2>جایگاه جهانی</h2>' + badge(fmt.format(data.worldStanding || 50) + ' از ۱۰۰', 'ok') + '</div>' +
			'<p class="muted">کشورهای در جنگ: ' + (wars || 'هیچ') + '</p></section>' +
			'<section class="card"><div class="card__head"><h2>پیمان تازه</h2></div>' +
			'<div class="form-row"><select class="input" id="treaty-target" aria-label="کشور طرف پیمان">' + options + '</select>' +
			'<select class="input" id="treaty-kind" aria-label="نوع پیمان">' + treatyOptions + '</select></div>' +
			'<button class="btn btn--primary btn--block" type="button" data-action="treaty-propose">پیشنهاد پیمان</button></section>' +
			'<h2 class="section-head">روابط</h2>' + (relations || '<p class="muted">هنوز رابطه‌ای ثبت نشده.</p>') +
			'<h2 class="section-head">پیمان‌های من</h2>' + (treaties ? '<div class="rows">' + treaties + '</div>' : '<p class="muted">پیمانی نداری.</p>') +
			'<h2 class="section-head">تحریم‌ها</h2>' + (sanctions ? '<div class="rows">' + sanctions + '</div>' : '<p class="muted">تحریمی روی تو نیست.</p>') +
			'<section class="card"><div class="card__head"><h2>تحریم تازه</h2></div>' +
			'<div class="form-row"><select class="input" id="sanction-target" aria-label="کشور تحریم‌شده">' + options + '</select>' +
			'<select class="input" id="sanction-severity" aria-label="شدت تحریم"><option value="1">سبک</option><option value="2">متوسط</option><option value="3">سنگین</option></select></div>' +
			'<input class="input" id="sanction-reason" maxlength="200" placeholder="دلیل تحریم" aria-label="دلیل تحریم" />' +
			'<button class="btn btn--danger btn--block" type="button" data-action="sanction-impose">اعمال تحریم</button></section>' +
			'<h2 class="section-head">شورای امنیت</h2>' + (resolutions ? '<div class="cards">' + resolutions + '</div>' : '<p class="muted">قطعنامه‌ای در جریان نیست.</p>') +
			'<section class="card"><div class="card__head"><h2>قطعنامه تازه</h2></div>' +
			'<div class="form-row"><select class="input" id="resolution-kind" aria-label="نوع قطعنامه">' +
			RESOLUTION_ORDER.map(function (kind) { return '<option value="' + kind + '">' + RESOLUTION_LABEL[kind] + '</option>'; }).join('') +
			'</select><select class="input" id="resolution-target" aria-label="کشور هدف"><option value="">بدون هدف</option>' + options + '</select></div>' +
			'<input class="input" id="resolution-title" maxlength="200" placeholder="عنوان قطعنامه" aria-label="عنوان قطعنامه" />' +
			'<textarea class="input input--area" id="resolution-body" maxlength="800" rows="3" placeholder="متن قطعنامه" aria-label="متن قطعنامه"></textarea>' +
			'<button class="btn btn--primary btn--block" type="button" data-action="resolution-propose">ثبت قطعنامه</button></section>' +
			'<h2 class="section-head">شبکه‌های جاسوسی</h2>' + (networks ? '<div class="rows">' + networks + '</div>' : '<p class="muted">شبکه‌ای نداری.</p>') +
			'<section class="card"><div class="card__head"><h2>شبکه تازه</h2></div>' +
			'<div class="form-row"><select class="input" id="network-target" aria-label="کشور هدف">' + options + '</select>' +
			'<select class="input" id="network-level" aria-label="سطح شبکه"><option value="1">سطح ۱</option><option value="2">سطح ۲</option><option value="3">سطح ۳</option></select></div>' +
			'<button class="btn btn--primary btn--block" type="button" data-action="network-build">ساخت شبکه</button></section>'
		);
	}

	var TREATY_LABEL = { nonaggression: 'عدم تجاوز', trade: 'تجارت', defense: 'دفاع مشترک', ceasefire: 'آتش‌بس', alliance: 'اتحاد', neutrality: 'بی‌طرفی' };
	var TREATY_ORDER = ['trade', 'nonaggression', 'defense', 'ceasefire', 'alliance', 'neutrality'];
	var RESOLUTION_LABEL = { sanction: 'تحریم', ceasefire: 'آتش‌بس', condemn: 'محکومیت', aid: 'کمک', expel: 'اخراج' };
	var RESOLUTION_ORDER = ['condemn', 'sanction', 'ceasefire', 'aid', 'expel'];
	var RESOLUTION_STATUS = { voting: 'در رأی‌گیری', passed: 'تصویب شد', vetoed: 'وتو شد', failed: 'رد شد', expired: 'منقضی' };

	// -------------------------------------------------------------- economy
	function fetchTaxPreview(cents) {
		var query = Number.isFinite(Number(cents)) ? '?cents=' + encodeURIComponent(Number(cents)) : '';
		return api('/policy/tax' + query).then(function (data) {
			state.taxPreview = data;
			return data;
		});
	}

	function utilityCardHtml() {
		var net = state.me ? state.me.utilities : null;
		if (!net) return '';
		var rows = (net.kinds || [])
			.map(function (row) {
				var reach = row.cap ? Math.round((row.level / row.cap) * 100) : 0;
				return (
					'<div class="row row--tight"><div class="row__body">' +
					'<div class="row__title">شبکهٔ ' + esc(row.label) + ' · سطح ' + fmt.format(row.level) + ' از ' + fmt.format(row.cap) + '</div>' +
					'<div class="row__meta">' + money(row.incomePerDay) + ' در روز · پوشش ' + fmt.format(reach) + '٪' +
					(row.price === null ? ' · زمین این کشور جای بیشتری ندارد' : ' · سطح بعدی ' + money(row.price)) + '</div></div>' +
					(row.price === null
						? '<span class="badge">تکمیل</span>'
						: '<button class="btn btn--primary" type="button" data-action="utility-upgrade" data-kind="' + esc(row.kind) + '">ارتقا</button>') +
					'</div>'
				);
			})
			.join('');
		return (
			'<section class="card" id="utility-card"><div class="card__head"><h2>آب، برق و گاز</h2>' +
			badge(fmt.format(net.level) + ' از ' + fmt.format(net.levelCap) + ' سطح', 'good') +
			'</div>' +
			'<p class="muted">هر سطح از این شبکه‌ها هم پول به خزانه می‌آورد و هم رضایت مردم را بالا می‌برد. سقف هر شبکه به وسعت کشور بسته است؛ کشور بزرگ‌تر می‌تواند بیشتر بسازد و بیشتر درآمد داشته باشد.</p>' +
			rows +
			'<div class="stats stats--stack">' +
			'<div class="stat"><span class="stat__label">درآمد شبکه در روز</span><strong>' + money(net.incomePerDay) + '</strong></div>' +
			'<div class="stat"><span class="stat__label">اثر روی رضایت</span><strong>+' + Number(net.mood || 0).toFixed(1) + '</strong></div>' +
			'</div></section>'
		);
	}

	function taxCardHtml() {
		var taxCents = state.me ? state.me.taxRateCents : 0;
		var taxDraft = state.taxDraft === null || state.taxDraft === undefined ? taxCents : state.taxDraft;
		var taxView = state.taxPreview || null;
		var taxBracket = taxView ? taxView.bracket : null;
		var taxDelta = taxView ? taxView.deltaPerDay : 0;
		var taxDrop = taxView ? taxView.moodDrop : 0;
		var brackets = (taxView && taxView.brackets) || [];
		var bracketChips = brackets
			.map(function (bracket) {
				var active = taxView && taxView.bracket && taxView.bracket.id === bracket.id;
				return (
					'<button class="chip' + (active ? ' chip--active' : '') + '" type="button" data-action="tax-pick" data-cents="' +
					Math.round((bracket.fromCents + bracket.toCents) / 2) + '" title="' + esc(bracket.noteFa) + '">' + esc(bracket.labelFa) + '</button>'
				);
			})
			.join('');
		return (
			'<section class="card" id="tax-card"><div class="card__head"><h2>مالیات</h2>' +
			badge(taxBracket ? esc(taxBracket.labelFa) : 'نرخ فعلی', taxDrop > 0 ? 'warn' : null) +
			'</div>' +
			'<p class="muted">مالیات از هر نفر در روز گرفته می‌شود. هر پله بالاتر خزانه را پرتر و رضایت مردم را پایین‌تر می‌برد؛ هزینه‌اش را قبل از ثبت ببین.</p>' +
			'<label class="label" for="tax-rate">نرخ مالیات: <strong id="tax-readout">' + fmt.format(taxDraft) + '٪</strong></label>' +
			'<input class="range" id="tax-rate" type="range" min="0" max="' + (taxView ? taxView.maxCents : 100) + '" step="1" value="' + taxDraft + '" data-tax-range />' +
			'<div class="chiprow">' + bracketChips + '</div>' +
			'<div class="stats stats--stack">' +
			'<div class="stat"><span class="stat__label">درآمد مالیات روزانه</span><strong>' + money(taxView ? taxView.taxPerDay : state.me ? state.me.taxPerDay : 0) + '</strong>' +
			(taxDelta === 0 ? '' : '<span class="stat__note">' + (taxDelta > 0 ? '+' : '') + money(taxDelta) + ' نسبت به نرخ فعلی</span>') + '</div>' +
			'<div class="stat"><span class="stat__label">رضایت هدف (متعادل می‌شود)</span><strong>' + fmt.format(taxView ? taxView.moodNow : 0) + ' → ' + fmt.format(taxView ? taxView.moodAfter : 0) + '</strong></div>' +
			'<div class="stat"><span class="stat__label">افت رضایت</span><strong class="' + (taxDrop > 0 ? 'warn' : '') + '">' + (taxDrop > 0 ? '−' + fmt.format(taxDrop) : 'بدون افت') + '</strong></div>' +
			'</div>' +
			'<div class="row__meta">هر ۱٪ مالیات حدود ' + fmt.format(taxView ? taxView.moodPerCent : 6) + ' واحد رضایت می‌گیرد' +
			(taxView && taxView.moodAfter <= 0 && taxView.cents > 0 ? ' · رضایت به کف صفر رسیده؛ نرخ بالاتر فقط مردم را می‌رنجاند' : '') +
			(taxBracket ? ' · ' + esc(taxBracket.noteFa) : '') + '</div>' +
			'<div class="form-row"><button class="btn btn--primary" type="button" data-action="tax-save">ثبت نرخ</button>' +
			'<button class="btn btn--ghost" type="button" data-action="tax-pick" data-cents="2">نرخ پایه</button></div></section>'
		);
	}

	function economyBody() {
		var data = state.economy;
		if (!data) return skeletonRows(3);
		var taxCard = taxCardHtml();
		var bank = data.bank || {};
		var market = data.market || { inflationBp: 0, items: [] };
		var people = data.people || null;
		var quotes = (market.items || []).slice(0, 8).map(function (row) {
			var item = null;
			var shop = state.shop || [];
			for (var i = 0; i < shop.length; i++) if (shop[i].id === row.itemId) item = shop[i];
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(item ? item.nameFa : row.itemId) + '</div>' +
				'<div class="row__meta">پایه ' + money(row.basePrice) + ' · عرضه ' + fmt.format(row.supply) + ' · تقاضا ' + fmt.format(row.demand) + '</div></div>' +
				'<span class="trend trend--' + (row.changePct > 0 ? 'up' : row.changePct < 0 ? 'down' : 'flat') + '">' + (row.changePct > 0 ? '+' : '') + fmt.format(row.changePct) + '٪</span></div>'
			);
		}).join('');
		var peopleCard = people
			? '<section class="card"><div class="card__head"><h2>مردم</h2>' + badge('رضایت ' + fmt.format(people.happiness), people.happiness >= 55 ? 'ok' : people.happiness <= 35 ? 'danger' : 'warn') + '</div>' +
				'<div class="stats">' +
				'<div class="stat"><span class="stat__label">جمعیت</span><strong>' + fmt.format(Math.round(people.population / 1000)) + ' هزار</strong></div>' +
				'<div class="stat"><span class="stat__label">تلفات</span><strong>' + fmt.format(people.casualties || 0) + '</strong></div>' +
				'<div class="stat"><span class="stat__label">آوارگان</span><strong>' + fmt.format(people.refugees || 0) + '</strong></div>' +
				'<div class="stat"><span class="stat__label">نیروی نظامی</span><strong>' + fmt.format(people.manpower || 0) + '</strong></div>' +
				'</div></section>'
			: '';
		var basket = (state.me && state.me.consumption) || [];
		var basketRows = basket.map(function (row) {
			var short = (row.shortfall || 0) > 0.5;
			return (
				'<div class="row row--tight"><div class="row__main">' +
				'<div class="row__title">' + esc(row.nameFa) + '</div>' +
				'<div class="row__meta">فروش روزانه ' + fmt.format(Math.round(row.soldPerDay || 0)) + ' · درآمد ' + money(row.incomePerDay || 0) + '</div></div>' +
				'<div class="row__end">' + badge(short ? 'کمبود ' + fmt.format(Math.round(row.shortfall)) : 'تأمین', short ? 'danger' : 'ok') + '</div>' +
				'</div>'
			);
		}).join('');
		var basketCard = basket.length
			? '<section class="card"><div class="card__head"><h2>سفرهٔ مردم</h2>' +
				badge('درآمد ' + money(basket.reduce(function (sum, row) { return sum + (row.incomePerDay || 0); }, 0)), 'ok') + '</div>' +
				'<p class="muted">آنچه مردم هر روز می‌خرند از انبار کم می‌شود؛ کمبود یعنی درآمد کمتر.</p>' +
				basketRows + '</section>'
			: '';
		return (
			'<section class="card"><div class="card__head"><h2>بانک جهانی</h2>' + badge('سود روزانه ' + fmt.format((bank.rateBpPerDay || 0) / 100) + '٪', null) + '</div>' +
			'<div class="stats">' +
			'<div class="stat"><span class="stat__label">بدهی</span><strong>' + money(bank.debt || 0) + '</strong></div>' +
			'<div class="stat"><span class="stat__label">سقف اعتبار</span><strong>' + money(bank.creditLimit || 0) + '</strong></div>' +
			'<div class="stat"><span class="stat__label">قابل برداشت</span><strong>' + money(bank.available || 0) + '</strong></div>' +
			'</div>' +
			'<div class="form-row"><input class="input" id="loan-amount" type="number" min="1" step="1000000" placeholder="مبلغ به دلار" aria-label="مبلغ وام" />' +
			'<button class="btn btn--primary" type="button" data-action="loan-borrow">وام</button>' +
			'<button class="btn btn--ghost" type="button" data-action="loan-repay">بازپرداخت</button></div></section>' +
			taxCard +
			utilityCardHtml() +
			basketCard +
			peopleCard +
			'<section class="card"><div class="card__head"><h2>تورم و بازار</h2>' + badge('تورم ' + fmt.format((market.inflationBp || 0) / 100) + '٪', 'warn') + '</div>' +
			(quotes || '<p class="muted">بازار خالی است.</p>') + '</section>'
		);
	}

	// ------------------------------------------------------------------ war
	/** A rotatable sphere of the target country's provinces; each pin is a name you can pick. */
	function provinceGlobeHtml() {
		var list = state.provincePicker || [];
		if (!list.length) {
			return '<div class="globe3d globe3d--empty"><p class="muted">اول کشور هدف را انتخاب کن تا استان‌هایش روی کره بیاید.</p></div>';
		}
		// A real map of the country's own provinces when the globe data is loaded:
		// the ball below is the fallback while it is still arriving.
		var map = globeCountryMapSvg(state.warForm.country, state.warForm.province);
		if (map) {
			var mapChips = list
				.map(function (province) {
					var picked = state.warForm.province === province.id;
					return (
						'<button class="chip chip--pick' + (picked ? ' is-picked' : '') + '" type="button" data-action="pick-province" ' +
						'data-province="' + esc(province.id) + '">' + esc(province.nameFa) + '</button>'
					);
				})
				.join('');
			var mapChosen = list.filter(function (province) { return province.id === state.warForm.province; })[0];
			return (
				'<div class="pmap">' + map + '</div>' +
				'<p class="small muted">روی خشکی همان استانی که می‌خواهی بزن؛ فهرست زیر هم راه دوم است.</p>' +
				'<div class="globe3d__legend">' + mapChips + '</div>' +
				(mapChosen ? '<p class="muted">استان انتخاب‌شده: <strong>' + esc(mapChosen.nameFa) + '</strong></p>' : '')
			);
		}
		var spin = Number(state.globeSpin) || 0;
		var count = list.length;
		var pins = list
			.map(function (province, index) {
				var phi = Math.acos(1 - (2 * (index + 0.5)) / count);
				var theta = Math.PI * (1 + Math.sqrt(5)) * index;
				var thetaDeg = Math.round(((theta * 180) / Math.PI) % 360);
				var phiDeg = Math.round(((phi * 180) / Math.PI) - 90);
				var picked = state.warForm.province === province.id;
				return (
					'<button class="globe3d__pin' + (picked ? ' is-picked' : '') + '" type="button" data-action="pick-province" ' +
					'data-province="' + esc(province.id) + '" ' +
					'style="--theta:' + thetaDeg + 'deg;--phi:' + phiDeg + 'deg" ' +
					'title="' + esc(province.nameFa) + '">' +
					'<span class="globe3d__dot"></span>' +
					'<span class="globe3d__label">' + esc(province.nameFa) + (province.isCapital ? ' ★' : '') + '</span>' +
					'</button>'
				);
			})
			.join('');
		var chips = list
			.map(function (province) {
				var picked = state.warForm.province === province.id;
				return (
					'<button class="chip chip--pick' + (picked ? ' is-picked' : '') + '" type="button" data-action="pick-province" ' +
					'data-province="' + esc(province.id) + '">' + esc(province.nameFa) + '</button>'
				);
			})
			.join('');
		var chosen = list.filter(function (province) { return province.id === state.warForm.province; })[0];
		return (
			'<div class="globe3d" data-drag="globe">' +
			'<div class="globe3d__stage" style="--spin:' + Math.round(spin) + 'deg">' +
			'<div class="globe3d__ball"></div>' +
			'<div class="globe3d__ring"></div>' +
			pins +
			'</div>' +
			'<span class="globe3d__hint">بکش تا بچرخد · روی نام استان بزن</span>' +
			'</div>' +
			'<div class="globe3d__legend">' + chips + '</div>' +
			(chosen ? '<p class="muted">استان انتخاب‌شده: <strong>' + esc(chosen.nameFa) + '</strong></p>' : '')
		);
	}

	/** The formal-declaration card: the 24h clock, or the price of a sneak attack. */
	function declarationRowHtml(countryId) {
		var list = state.declarations || [];
		var found = null;
		for (var i = 0; i < list.length; i++) if (list[i].targetCountry === countryId) found = list[i];
		if (found && found.ready) {
			return (
				'<div class="notice notice--ok"><b>اعلام جنگ رسمی ثبت شده</b>' +
				'<p class="small">مهلت ۲۴ ساعته تمام شده؛ حمله رسمی است و اعتماد یا اعتبار جهانی کم نمی‌شود.</p></div>'
			);
		}
		if (found) {
			return (
				'<div class="notice"><b>اعلام جنگ رسمی در جریان است</b>' +
				'<p class="small">تا پایان مهلت ' + flightLabel(found.secondsLeft) + ' مانده. تا آن موقع شلیک بسته است.</p></div>'
			);
		}
		return (
			'<div class="notice notice--warn"><b>هنوز جنگ را اعلام نکرده‌ای</b>' +
			'<p class="small">اعلام رسمی رایگان است و ۲۴ ساعت بعد در را باز می‌کند. حمله بدون اعلام، غافلگیرانه است: ۴۰− اعتبار جهانی و ۴۰− اعتماد.</p>' +
			'<button class="btn btn--sm" type="button" data-action="declare-war" data-country="' + esc(countryId) + '">اعلام جنگ رسمی</button></div>'
		);
	}

	function fetchDeclarations() {
		return api('/diplomacy/war-declarations').then(function (data) {
			state.declarations = data.declarations || [];
		});
	}

	function warFrontBody() {
		var data = state.war;
		if (!data) return skeletonRows(3);
		var fronts = (data.provinces || []).map(function (group) {
			var rows = (group.provinces || []).map(function (province) {
				var assets = (province.assets || []).map(function (asset) {
					var health = Math.max(0, Math.min(100, asset.health || 0));
					return (
						'<div class="asset"><span class="asset__name">' + esc(asset.nameFa) + '</span>' +
						barRow(health, health > 60 ? 'ok' : health > 25 ? 'warn' : 'danger') +
						(asset.destroyed || health < 40
							? '<button class="btn btn--sm btn--ghost" type="button" data-action="repair" data-asset="' + esc(asset.id) + '">بازسازی</button>'
							: '<span class="asset__health">' + fmt.format(Math.round(health)) + '٪</span>') +
						'</div>'
					);
				}).join('');
				return (
					'<details class="province"' + (province.isCapital ? ' open' : '') + '>' +
					'<summary><span>' + esc(province.nameFa) + (province.isCapital ? ' (پایتخت)' : '') + '</span>' +
					'<span class="muted">' + fmt.format(Math.round((province.population || 0) / 1000)) + ' هزار نفر</span></summary>' +
					(assets || '<p class="muted">زیرساختی ثبت نشده.</p>') +
					'</details>'
				);
			}).join('');
			return '<section class="card"><div class="card__head"><h2>' + esc(group.countryName) + '</h2></div>' + rows + '</section>';
		}).join('');
		var occupied = (data.occupied || []).map(function (row) {
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(row.nameFa) + '</div>' +
				'<div class="row__meta">' + esc(row.countryName) + ' · پادگان ' + fmt.format(row.garrison || 0) + '</div></div>' +
				badge('اشغال', 'warn') + '</div>'
			);
		}).join('');
		var tribute = data.tribute || { perDay: 0, provinces: [] };
		var crimes = (data.crimes || []).slice(0, 5).map(function (row) {
			return '<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(CRIME_LABEL[row.kind] || row.kind) + '</div>' +
				'<div class="row__meta">' + esc(countryNameOf(row.countryId)) + ' · ' + fmt.format(row.civilianDeaths || 0) + ' غیرنظامی</div></div></div>';
		}).join('');
		var targets = (state.countries || []).filter(function (c) { return !state.me || c.ownerId !== state.me.id; });
		var targetOptions = targets.map(function (c) {
			return '<option value="' + esc(c.id) + '"' + (state.warForm.country === c.id ? ' selected' : '') + '>' + esc(countryLabel(c)) + '</option>';
		}).join('');
		var provinces = (state.provincePicker || []).map(function (province) {
			return '<option value="' + esc(province.id) + '"' + (state.warForm.province === province.id ? ' selected' : '') + '>' + esc(province.nameFa) + '</option>';
		}).join('');
		var ground = state.ground || { modes: [], units: [], contacts: [], reconOwned: false };
		var modeOptions = (ground.modes || []).map(function (mode) {
			return '<option value="' + esc(mode.id) + '">' + esc(mode.label) + ' · ' + String(mode.pricePer1000 / 1e6).replace('.0', '') + 'M به‌ازای هر هزار نفر</option>';
		}).join('');
		var convoys = (ground.units || []).map(function (unit) {
			var left = Math.max(0, (unit.arriveAt || 0) - Math.floor(Date.now() / 1000));
			return '<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(unit.modeFa) + ' · ' + fmt.format(unit.troops) + ' سرباز</div>' +
				'<div class="row__meta">' + esc(countryNameOf(unit.countryId)) + ' · ' + (left > 0 ? 'رسیدن ' + countLabel(left) : 'در حال نبرد') + '</div></div>' +
				badge(left > 0 ? fmt.format(Math.round((unit.progress || 0) * 100)) + '٪ راه' : 'رسید', left > 0 ? 'warn' : 'ok') + '</div>';
		}).join('');
		var contacts = (ground.contacts || []).map(function () {
			return '<div class="row row--tight"><div class="row__body"><div class="row__title">تماس ناشناس</div>' +
				'<div class="row__meta">ارتش در حرکت · مقصد نامعلوم</div></div>' + badge('قرمز', 'danger') + '</div>';
		}).join('');
		return (
			'<section class="card"><div class="card__head"><h2>حمله زمینی</h2></div>' +
			'<p class="muted">برای گرفتن کشور باید زمینی پیش رفت؛ استان به استان. فاصله، قدرت مهاجم را کم می‌کند.</p>' +
			'<h2 class="section-head">نقشهٔ استان‌های هدف</h2>' +
			provinceGlobeHtml() +
			'<label class="label" for="invade-country">کشور هدف</label>' +
			'<select class="input" id="invade-country" data-action="pick-country">' +
			'<option value="">انتخاب کن…</option>' + targetOptions + '</select>' +
			'<label class="label" for="invade-province">استان</label>' +
			'<select class="input" id="invade-province">' +
			(provinces || '<option value="">اول کشور را انتخاب کن</option>') + '</select>' +
			(state.warForm.country ? declarationRowHtml(state.warForm.country) : '') +
			'<label class="label" for="invade-mode">شیوهٔ انتقال</label>' +
			'<select class="input" id="invade-mode">' +
			(modeOptions || '<option value="apc">نفربر زرهی</option>') + '</select>' +
			'<div class="form-row form-row--split">' +
			'<label class="field"><span class="label">تانک</span><input class="input" id="invade-tanks" type="number" min="0" value="0" /></label>' +
			'<label class="field"><span class="label">سرباز</span><input class="input" id="invade-troops" type="number" min="0" value="2000" /></label>' +
			'</div>' +
			'<button class="btn btn--danger btn--block" type="button" data-action="ground-launch">اعزام نیرو</button>' +
			(convoys ? '<h2 class="section-head">نیروهای در راه</h2><div class="rows">' + convoys + '</div>' : '') +
			(contacts ? '<h2 class="section-head">تماس‌های ماهواره</h2><div class="rows">' + contacts + '</div>' : '') +
			'</section>' +
			fronts +
			'<h2 class="section-head">سرزمین‌های اشغالی</h2>' + (occupied ? '<div class="rows">' + occupied + '</div>' : '<p class="muted">چیزی در اشغال تو نیست.</p>') +
			'<div class="callout"><span>خراج روزانه از سرزمین‌های اشغالی</span><strong>' + money(tribute.perDay || 0) + '</strong></div>' +
			'<h2 class="section-head">جنایات جنگی ثبت‌شده</h2>' + (crimes ? '<div class="rows">' + crimes + '</div>' : '<p class="muted">پرونده‌ای باز نیست.</p>')
		);
	}

	var CRIME_LABEL = { 'civilian-strike': 'حمله به غیرنظامیان', 'hospital-strike': 'حمله به بیمارستان', 'siege': 'محاصره', massacre: 'کشتار', execution: 'اعدام‌های میدانی' };

	function renderWar() {
		var seg =
			'<div class="segmented" role="tablist" aria-label="بخش حمله زمینی">' +
			segButton('war', 'front', 'جبهه و حمله', state.warTab) +
			segButton('war', 'reports', 'گزارش نبردها', state.warTab) +
			'</div>';
		panels.war.innerHTML =
			'<div class="screen-head"><div><h1>حمله زمینی</h1><p>استان‌ها، زیرساخت، حمله زمینی و گزارش‌ها.</p></div></div>' +
			seg + warMissilesHtml() + (state.warTab === 'reports' ? '<div id="war-reports"></div>' : warFrontBody());
		if (state.warTab === 'reports') renderBattles(document.getElementById('war-reports'));
		// Reaching the war desk before the map tab leaves the outline data unfetched.
		if (
			state.warTab !== 'reports' &&
			(state.provincePicker || []).length &&
			state.warMapTried !== (state.warForm.country || '') &&
			!globeCountryMapSvg(state.warForm.country, state.warForm.province)
		) {
			state.warMapTried = state.warForm.country || '';
			globeMapWarm(function () {
				if (state.tab === 'war') renderWar();
			});
		}
		if (state.warTimer) window.clearInterval(state.warTimer);
		if ((state.missiles || []).length) state.warTimer = window.setInterval(paintWarArrivals, 1000);
	}

	function countLabel(seconds) {
		if (seconds <= 0) return 'رسید';
		if (seconds < 60) return fmt.format(seconds) + ' ثانیه';
		var minutes = Math.floor(seconds / 60);
		var rest = seconds % 60;
		return fmt.format(minutes) + ' دقیقه' + (rest ? ' و ' + fmt.format(rest) + ' ثانیه' : '');
	}

	function paintWarArrivals() {
		var cells = panels.war.querySelectorAll('[data-arrive]');
		for (var i = 0; i < cells.length; i++) {
			var left = Number(cells[i].getAttribute('data-arrive')) - Math.floor(Date.now() / 1000);
			cells[i].textContent = left > 0 ? 'رسیدن ' + countLabel(left) : 'رسید';
		}
	}

	/** Missiles in the air: mine, the ones at me, and (with a satellite) the world's. */
	function warMissilesHtml() {
		var list = state.missiles || [];
		if (!list.length) return '';
		var rows = list
			.map(function (strike) {
				var target = strike.own ? strike.to : strike.from;
				var names = (strike.missiles || [])
					.map(function (entry) {
						return fmt.format(entry.quantity) + '× ' + esc(entry.nameFa);
					})
					.join(' · ');
				var label = strike.own ? 'شلیک تو به ' : strike.incoming ? 'موشک به سمت تو از ' : 'موشک ';
				var left = Math.max(0, strike.arriveAt - Math.floor(Date.now() / 1000));
				return (
					'<div class="battle">' +
					'<div class="battle__top"><div class="battle__who"><span aria-hidden="true">🚀</span>' +
					'<span class="row__name">' + label + esc(target.nameFa || target.name) + '</span></div>' +
					'<span class="chip' + (strike.incoming && !strike.own ? ' chip--danger' : '') + '" data-arrive="' + strike.arriveAt + '">' +
					(left > 0 ? 'رسیدن ' + countLabel(left) : 'رسید') + '</span></div>' +
					'<div class="battle__meta"><span>' + names + '</span><span>' + fmt.format(strike.distanceKm) + ' km</span>' +
					'<span>' + fmt.format(strike.speedKmPerSec) + ' km/s</span></div></div>'
				);
			})
			.join('');
		return '<div class="card"><div class="card__head"><h2>موشک‌های در راه</h2>' + badge(fmt.format(list.length) + ' شلیک', 'warn') + '</div>' + rows + '</div>';
	}

	// --------------------------------------------------------------- events
	function eventCard(event) {
		var choices = (event.choices || []).map(function (choice) {
			var price = choice.cost
				? money(choice.cost)
				: choice.costPct
					? fmt.format(choice.costPct) + '٪ از خزانه'
					: 'بی‌هزینه';
			return (
				'<button class="choice" type="button" data-action="event-respond" data-event="' + esc(event.id) + '" data-choice="' + esc(choice.id) + '">' +
				'<span class="choice__label">' + esc(choice.labelFa) + '</span>' +
				'<span class="choice__meta">' + esc(choice.descFa) + ' · ' + price + '</span>' +
				'</button>'
			);
		}).join('');
		return (
			'<article class="card event">' +
			'<div class="card__head"><h3>' + esc(event.titleFa) + '</h3>' + badge(EVENT_KIND[event.kind] || 'رویداد', event.scope === 'world' ? 'warn' : null) + '</div>' +
			'<p class="muted">' + esc(event.bodyFa) + '</p>' +
			(choices ? '<div class="choices">' + choices + '</div>' : '<p class="muted">بی‌نیاز به تصمیم؛ اثرش خودکار اعمال شد.</p>') +
			'</article>'
		);
	}

	var EVENT_KIND = { economy: 'اقتصادی', disaster: 'بلای طبیعی', politics: 'سیاسی', war: 'جنگی', health: 'بهداشتی', social: 'اجتماعی', discovery: 'اکتشاف' };

	function newsList() {
		var rows = (state.news || []).slice(0, 8).map(function (item) {
			return (
				'<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(item.titleFa || item.title || 'خبر') + '</div>' +
				'<div class="row__meta">' + esc(item.bodyFa || '') + '</div></div></div>'
			);
		}).join('');
		return '<h2 class="section-head">اخبار جهان</h2>' + (rows ? '<div class="rows">' + rows + '</div>' : '<p class="muted">خبری نرسیده.</p>');
	}

	function renderEvents() {
		var desk = state.events || { world: [], country: [], recent: [] };
		var open = (desk.world || []).concat(desk.country || []);
		var cards = open.map(eventCard).join('');
		var recent = (desk.recent || []).filter(function (event) {
			return open.indexOf(event) < 0;
		}).slice(0, 6).map(function (event) {
			return '<div class="row row--tight"><div class="row__body"><div class="row__title">' + esc(event.titleFa) + '</div>' +
				'<div class="row__meta">' + (event.resolvedAt || event.resolved_at ? 'بسته شد' : 'در جریان') + '</div></div></div>';
		}).join('');
		panels.events.innerHTML =
			'<div class="screen-head"><div><h1>رویدادها</h1><p>آنچه جهان و کشور تو با آن روبه‌رو شده، و تصمیمی که می‌خواهد.</p></div></div>' +
			(cards ? '<div class="cards">' + cards + '</div>' : '<div class="empty"><h3>رویداد بازی در جریان نیست</h3><p>رویدادها هر روز بازبینی می‌شوند؛ کمی بعد سر بزن.</p></div>') +
			(recent ? '<h2 class="section-head">رویدادهای گذشته</h2><div class="rows">' + recent + '</div>' : '') +
			newsList();
	}


	function storeNote(item) {
		if (item.unknown) {
			return 'این موشک در فهرست فعلی بازی نیست؛ شناسه‌اش ' + item.id + ' است و آمارش خوانده نشد.';
		}
		if (item.kind === 'missile') {
			return 'سرعت ' + fmt.format(item.speedKmPerSec || 0) + ' کیلومتر بر ثانیه · آسیب ' + fmt.format(item.damage || 0);
		}
		if (item.kind === 'mine' || item.kind === 'farm') {
			var note = 'تولید روزانه ' + fmt.format(item.yieldUnits || 0) + ' واحد به انبار';
			if (item.yieldCommodity === 'rice') note += ' — درآمد از سفرهٔ مردم، بسته به جمعیت';
			return note;
		}
		if (item.kind === 'defense') {
			var capacity = item.capacity || 0;
			return 'پدافند ردیف ' + fmt.format(item.tier || 1) +
				(capacity ? ' (هر یک ' + fmt.format(capacity) + ' موشک هم‌رده یا پایین‌تر را مهار می‌کند)' : '');
		}
		if (item.kind === 'tank') return 'زرهی برای حملهٔ زمینی';
		return 'کالای انبار';
	}

	function storeRow(item, quantity, note) {
		var chip = item.tier ? '<span class="chip">ردیف ' + fmt.format(item.tier) + '</span>' : '';
		return (
			'<div class="row"><div class="row__body">' +
			'<div class="row__title">' + esc(item.nameFa || item.name || item.id) + ' <span class="muted num">×' + fmt.format(quantity) + '</span></div>' +
			'<div class="row__meta">' + esc(note) + '</div></div>' + chip + '</div>'
		);
	}

	/** The warehouse: what the player owns, where it is stored, and the clock it runs on. */
	function renderStore() {
		var me = state.me || {};
		var inv = inventoryMap();
		var storage = me.storage || { silos: 0, capacity: 0, missiles: 0 };
		var missiles = ownedMissiles();
		var others = [];
		var ids = Object.keys(inv).sort();
		for (var i = 0; i < ids.length; i++) {
			var id = ids[i];
			if (id.indexOf('missile') === 0 || !(inv[id] > 0)) continue;
			var item = itemById(id);
			if (item) others.push({ item: item, owned: inv[id] });
		}
		var capacity = storage.capacity > 0 ? fmt.format(storage.capacity) : '—';
		var used = Math.min(100, storage.capacity > 0 ? Math.round((storage.missiles / storage.capacity) * 100) : 0);
		var missileRows = missiles.map(function (entry) {
			return storeRow(entry.item, entry.owned, storeNote(entry.item));
		}).join('');
		var otherRows = others.map(function (entry) {
			return storeRow(entry.item, entry.owned, storeNote(entry.item));
		}).join('');
		panels.store.innerHTML =
			'<div class="screen-head"><div><h1>انبار</h1><p>هرچه داری، یک‌جا: خزانه، موشک‌ها، سیلوها و تجهیزات.</p></div>' +
			'<button class="btn btn--sm btn--ghost" type="button" data-go="shop">خرید</button></div>' +
			'<div class="cards">' +
			'<div class="card"><div class="row__meta">خزانه</div><div class="row__title num" data-live-money aria-label="موجودی">—</div></div>' +
			'<div class="card"><div class="row__meta">ساعت سرور</div><div class="row__title num" data-live-clock>—</div></div>' +
			'</div>' +
			'<div class="rows">' +
			'<div class="row row--tight"><div class="row__body"><div class="row__title">موشک در انبار</div>' +
			'<div class="row__meta">' + fmt.format(storage.missiles || 0) + ' از ظرفیت ' + capacity + ' (' + fmt.format(used) + '٪)</div></div></div>' +
			'<div class="row row--tight"><div class="row__body"><div class="row__title">سیلوهای آماده</div>' +
			'<div class="row__meta">' + (storage.silos ? fmt.format(storage.silos) + ' سیلو، هر یک ' + fmt.format(Math.round(storage.capacity / storage.silos)) + ' موشک' : 'هنوز سیلویی ساخته نشده؛ با سومین موشک خودش ساخته می‌شود') + '</div></div></div>' +
			'<div class="row row--tight"><div class="row__body"><div class="row__title">درآمد روزانه</div>' +
			'<div class="row__meta">' + money(me.incomePerDay || 0) + ' · مالیات ' + money(me.taxPerDay || 0) + '</div></div></div>' +
			'</div>' +
			'<h2 class="section-head">موشک‌ها</h2>' +
			(missileRows ? '<div class="rows">' + missileRows + '</div>' : '<div class="empty"><h3>موشکی در انبار نیست</h3><p>از بازار موشک بخر؛ اولین حمله‌ات با فاتح-۱۱۰ ارزان درمی‌آید.</p><button class="btn btn--primary" type="button" data-go="shop">رفتن به بازار</button></div>') +
			'<h2 class="section-head">تجهیزات و کالا</h2>' +
			(otherRows ? '<div class="rows">' + otherRows + '</div>' : '<p class="muted">تجهیزات دیگری نداری: معدن، پدافند و تانک از بازار می‌آید.</p>');
		paintMoney();
		paintClock();
	}

	/** The clock of one log line: the day and the minute in Tehran, Latin digits. */
	function logWhen(at) {
		var stamp = new Date(at * 1_000).toLocaleString('en-GB', {
			timeZone: 'Asia/Tehran',
			day: '2-digit',
			month: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
		return stamp.replace(',', '');
	}

	function logSentence(entry) {
		var other = esc(entry.other);
		var where = entry.province ? ' در ' + esc(entry.province) : '';
		if (entry.kind === 'ground') {
			return entry.side === 'incoming'
				? 'حملهٔ زمینی ' + other + ' به خاک تو' + where
				: 'حملهٔ زمینی تو به ' + other + where;
		}
		return entry.side === 'incoming'
			? 'حملهٔ موشکی ' + other + ' به کشور تو · ' + fmt.format(entry.fired) + ' موشک'
			: 'حملهٔ موشکی تو به ' + other + ' · ' + fmt.format(entry.fired) + ' موشک';
	}

	function logDetail(entry) {
		var parts = [];
		if (entry.kind === 'missile') {
			parts.push('پدافند ' + fmt.format(entry.intercepted) + ' موشک را مهار کرد');
			parts.push(fmt.format(entry.hits) + ' به هدف خورد');
		} else {
			parts.push(fmt.format(entry.troops) + ' سرباز');
			parts.push(entry.won ? (entry.side === 'incoming' ? 'استان از دست رفت' : 'استان گرفته شد') : 'حمله پس زده شد');
		}
		if (entry.captured && entry.side === 'incoming') parts.push('اشغال شد');
		if (entry.civilianLosses) parts.push(fmt.format(entry.civilianLosses) + ' غیرنظامی کشته شد');
		return parts.join(' · ');
	}

	function renderLog() {
		var entries = state.log || [];
		var rows = entries
			.map(function (entry) {
				var badge =
					entry.side === 'incoming'
						? '<span class="badge badge--danger">' + (entry.kind === 'ground' ? 'حملهٔ زمینی' : 'حملهٔ موشکی') + '</span>'
						: '<span class="badge badge--ok">عملیات تو</span>';
				var targets = '';
				if (entry.targets && entry.targets.length) {
					targets =
						'<div class="row__meta">مراکز: ' +
						entry.targets
							.map(function (target) {
								return esc(target.nameFa) + (target.destroyed ? ' (از بین رفت)' : ' (آسیب دید)');
							})
							.join(' · ') +
						'</div>';
				}
				return (
					'<div class="row row--tight"><div class="row__body">' +
					'<div class="row__title">' + logSentence(entry) + ' ' + badge + '</div>' +
					'<div class="row__meta">' + esc(logWhen(entry.at)) + ' · ' + logDetail(entry) + '</div>' +
					targets +
					'</div></div>'
				);
			})
			.join('');
		panels.log.innerHTML =
			'<div class="screen-head"><div><h1>گزارش کشور</h1><p>هر حمله‌ای که به کشورت شد یا خودت فرستادی، با مهار پدافند و خسارتش.</p></div></div>' +
			(rows
				? '<div class="rows">' + rows + '</div>'
				: '<div class="empty"><h3>هنوز جنگی در گزارش نیست</h3><p>از لحظه‌ای که حمله‌ای به کشورت برسد یا خودت حمله کنی، اینجا نوشته می‌شود.</p></div>');
	}

	function fetchFactories() {
		state.err.factories = null;
		return api('/factories').then(function (data) {
			state.factoryRows = data.factories || [];
		});
	}

	function factoryInputLine(input) {
		var short = input.have < input.units;
		return (
			'<span' + (short ? ' class="warn"' : '') + '>' +
			esc(input.nameFa) + ' ' + fmt.format(input.units) + ' (دارد ' + fmt.format(input.have) + ')' +
			'</span>'
		);
	}

	function factoriesHtml() {
		var list = state.factoryRows || [];
		var sheet = state.factories || null;
		var full = !!sheet && sheet.max > 0 && sheet.count >= sheet.max;
		var poor = !!sheet && sheet.price > 0 && ((state.me && state.me.money) || 0) < sheet.price;
		var rows = list
			.map(function (factory) {
				var badge = factory.destroyed
					? '<span class="badge badge--danger">ویران</span>'
					: factory.running
						? '<span class="badge badge--ok">در کار</span>'
						: '<span class="badge badge--warn">خواب</span>';
				var dial =
					'<div class="row__actions">' +
					'<button class="icon-btn" type="button" data-action="factory-batches" data-asset="' + esc(factory.id) + '" data-delta="-1" aria-label="یکی کمتر"' + (factory.batches <= 0 ? ' disabled' : '') + '>−</button>' +
					'<span class="num">' + fmt.format(factory.batches) + ' بسته در روز</span>' +
					'<button class="icon-btn" type="button" data-action="factory-batches" data-asset="' + esc(factory.id) + '" data-delta="1" aria-label="یکی بیشتر"' + (factory.batches >= factory.maxBatches ? ' disabled' : '') + '>+</button>' +
					'</div>';
				return (
					'<article class="row"><div class="row__body">' +
					'<div class="row__title">' + esc(factory.typeFa) + ' ' + badge + '</div>' +
					'<div class="row__meta">' + esc(factory.siteFa) + ' · ' + esc(factory.countryFa) + ' · توان ' + fmt.format(factory.maxBatches) + ' بسته در روز</div>' +
					'<div class="row__meta">می‌خورد: ' + factory.inputs.map(factoryInputLine).join(' + ') + '</div>' +
					'<div class="row__meta">می‌دهد: ' + esc(factory.output.nameFa) + ' ' + fmt.format(factory.output.units) + ' در روز</div>' +
					(factory.blocked ? '<div class="row__meta">' + esc(factory.blocked) + '</div>' : '') +
					dial +
					'</div></article>'
				);
			})
			.join('');
		return (
			catalogueCard(state.factoryTypes, full, poor) +
			(rows
				? '<div class="rows">' + rows + '</div>'
				: '<div class="empty"><h3>کارخانه‌ای در کشور تو نیست</h3><p>از فهرست بالا یکی بساز؛ کارخانه بخشی از مراکز مهم کشور می‌شود.</p></div>')
		);
	}

	function renderFactories() {
		renderIndustry();
	}

	function renderTab(tab) {
		if (tab === 'factories') tab = 'industry';
		if (tab === 'command') renderCommand();
		else if (tab === 'map') renderMap();
		else if (tab === 'shop') renderShop();
		else if (tab === 'store') renderStore();
		else if (tab === 'log') renderLog();
		else if (tab === 'state') renderState();
		else if (tab === 'industry') renderIndustry();
		else if (tab === 'war') renderWar();
		else if (tab === 'events') renderEvents();
		else if (tab === 'battles') renderBattles();
		else if (tab === 'board') renderBoard();
		applyWheelPick();
	}

	/**
	 * A verb picked on the globe lands here: the panel is painted, then the country
	 * it was picked for is selected in whichever form that panel owns.
	 */
	function applyWheelPick() {
		var pick = state.wheelPick;
		if (!pick) return;
		if (!pick.select) {
			state.wheelPick = null;
			return;
		}
		var field = document.querySelector(pick.select);
		// The panel may still be loading its list: keep the pick for its next paint,
		// but never longer than a quarter minute.
		if (!field) {
			if (Date.now() - (pick.at || 0) > 15000) state.wheelPick = null;
			return;
		}
		state.wheelPick = null;
		if (pick.value === null || pick.value === undefined) return;
		field.value = pick.value;
		if (field.value !== pick.value) {
			toast('این گزینه در فهرست نبود؛ خودت انتخابش کن.', 'error');
			return;
		}
		if (field.scrollIntoView) field.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	function hasData(tab) {
		if (tab === 'command') return !!state.me;
		if (tab === 'map') return !!state.countries;
		if (tab === 'shop') return !!state.shop;
		if (tab === 'store') return !!state.me && !!state.shop;
		if (tab === 'log') return !!state.log;
		if (tab === 'state') return !!state.parliament || !!state.blocs;
		if (tab === 'industry') return !!state.market;
		if (tab === 'war') return !!state.war;
		if (tab === 'events') return !!state.events;
		if (tab === 'battles') return !!state.battles;
		return !!state.board;
	}

	function fetchMe() {
		return api('/me').then(syncClock);
	}

	function fetchShop() {
		return api('/shop').then(function (data) {
			state.shop = data.items || [];
		});
	}

	function fetchCountries() {
		return api('/countries').then(function (data) {
			state.countries = data.countries || [];
		});
	}

	function fetchBattles() {
		return api('/attacks?limit=20').then(function (data) {
			state.battles = data.battles || [];
			state.missiles = data.missiles || [];
		});
	}

	function fetchBoard() {
		return api('/leaderboard').then(function (data) {
			state.board = data.entries || [];
		});
	}

	function fetchLog() {
		state.err.log = null;
		return api('/log').then(function (data) {
			state.log = data.entries || [];
		});
	}

	function fetchState() {
		state.err.state = null;
		return Promise.all([
			state.countries ? Promise.resolve() : fetchCountries(),
			state.me ? Promise.resolve() : fetchMe().catch(function () {}),
			api('/parliament').then(function (data) { state.parliament = data; }),
			api('/blocs').then(function (data) { state.blocs = data; }),
			api('/demands').then(function (data) { state.demands = data; }),
			api('/cyber').then(function (data) { state.cyberOps = data.operations || []; }).catch(function () { state.cyberOps = []; }),
			api('/diplomacy').then(function (data) { state.diplomacy = data; }).catch(function () { state.diplomacy = null; }),
			api('/bank').then(function (data) { state.bank = data; }).catch(function () { state.bank = null; }),
			api('/market').then(function (data) { state.marketQuotes = data; }).catch(function () { state.marketQuotes = null; }),
			api('/people').then(function (data) { state.people = data; }).catch(function () { state.people = null; }),
			fetchTaxPreview().catch(function () { state.taxPreview = null; })
		]).then(function () {
			if (!state.economy) state.economy = {};
			state.economy.bank = state.bank || {};
			state.economy.market = state.marketQuotes || { inflationBp: 0, items: [] };
			state.economy.people = state.people;
		});
	}

	function fetchIndustry() {
		state.err.industry = null;
		return Promise.all([
			api('/trade').then(function (data) { state.market = data; }),
			api('/industry').then(function (data) {
				state.lines = data.lines || [];
				state.factories = data.factories || null;
				state.factoryTypes = data.types || [];
			}),
			api('/research').then(function (data) { state.techs = data.techs || []; }),
			api('/shop').then(function (data) { state.shop = data.items || data.shop || []; }).catch(function () {})
		]);
	}

	function fetchWar() {
		state.err.war = null;
		return Promise.all([
			api('/war').then(function (data) { state.war = data; }),
			api('/attacks?limit=20').then(function (data) {
				var before = (state.missiles || []).length;
				state.battles = data.battles || [];
				state.missiles = data.missiles || [];
				if (before > state.missiles.length && state.globeFocus) globeReloadSites();
			}).catch(function () { state.battles = []; state.missiles = []; }),
			api('/countries').then(function (data) { state.countries = data.countries || []; }).catch(function () {}),
			api('/ground').then(function (data) { state.ground = data; }).catch(function () { state.ground = null; })
		]);
	}

	function fetchEvents() {
		state.err.events = null;
		return Promise.all([
			api('/events').then(function (data) { state.events = data; }),
			api('/news').then(function (data) { state.news = data.news || data.items || []; }).catch(function () { state.news = []; })
		]);
	}

	function fetchProvinces(countryId) {
		return api('/countries/' + encodeURIComponent(countryId) + '/provinces').then(function (data) {
			state.provincePicker = data.provinces || [];
		});
	}

	function loadTab(tab, force) {
		if (tab === 'factories') tab = 'industry';
		if (!force && hasData(tab)) {
			renderTab(tab);
			return Promise.resolve();
		}
		panels[tab].innerHTML = skeletonPanel(tab);
		state.err[tab] = null;
		var job;
		if (tab === 'command')
			job = Promise.all([fetchMe(), fetchCountries().catch(function () {}), fetchTaxPreview().catch(function () { state.taxPreview = null; })]);
		else if (tab === 'map') job = fetchCountries();
		else if (tab === 'shop') job = fetchShop();
		else if (tab === 'store') job = Promise.all([fetchMe(), fetchShop()]);
		else if (tab === 'log') job = fetchLog();
		else if (tab === 'state') job = fetchState();
		else if (tab === 'industry') job = Promise.all([fetchIndustry(), fetchFactories()]);
		else if (tab === 'war') job = Promise.all([fetchWar(), fetchDeclarations().catch(function () {})]);
		else if (tab === 'events') job = fetchEvents();
		else if (tab === 'battles') job = fetchBattles();
		else job = fetchBoard();
		return job.then(
			function () {
				renderTab(tab);
			},
			function (err) {
				if (isSessionError(err)) {
					logout();
					toast('نشست منقضی شد؛ دوباره وارد شو.', 'error');
					return;
				}
				panels[tab].innerHTML = errorPanel(tab, errText(err));
			}
		);
	}
`;
