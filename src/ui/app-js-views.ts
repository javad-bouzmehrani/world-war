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
			'<p class="hero__line"><span class="live-dot" aria-hidden="true"></span><span>درآمد زنده از معدن‌ها</span>' +
			'<span aria-hidden="true">·</span><span>روزی <b class="num">' + esc(money(me.incomePerDay)) + '</b></span></p>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-go="map">حمله به یک کشور</button>' +
			'<button class="btn btn--ghost" type="button" data-go="shop">خرید معدن و موشک</button>' +
			'</div>' +
			'<div class="stats">' +
			statCell('معدن', fmt.format(countOfKind(inv, 'mine'))) +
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
			'<section class="card account">' +
			'<div><div class="account__name">' + esc(me.name) + '</div><div class="tiny faint">در بازی از ' +
			esc(relTime(me.createdAt)) + ' · ' + fmt.format(me.attacksLost || 0) + ' نبرد باخته</div></div>' +
			'<button class="btn btn--sm btn--danger" type="button" data-action="logout">خروج از حساب</button>' +
			'</section>';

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
			'<canvas class="globe__canvas" id="globe-canvas" role="img" aria-label="کرهٔ سه‌بعدی کشورهای بازی؛ بکش تا بچرخد و روی کشور بزن تا هدف را انتخاب کنی"></canvas>' +
			'<div class="globe__legend" id="globe-legend"></div>' +
			'<p class="globe__hint" id="globe-hint" hidden>بکش تا بچرخد · روی کشور بزن</p>' +
			'</div>'
		);
	}

	function renderMap() {
		panels.map.innerHTML =
			'<div class="screen-head">' +
			'<div><h1>نقشه جهان</h1><p>با موشک، یکپارچگی کشور را تا صفر پایین بیاور تا تصرف شود. هر ۳۰ ثانیه یک حمله.</p></div>' +
			'<div class="map-tools"><input class="input" id="map-search" type="search" placeholder="جستجوی کشور یا مالک…" aria-label="جستجوی کشور یا مالک" value="' +
			esc(state.mapQuery) + '"></div>' +
			'</div>' +
			globeCardHtml() +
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
		if (item.kind === 'mine') {
			var roi = item.dailyIncome ? Math.ceil(item.price / item.dailyIncome) : 0;
			return 'در روز <b>' + esc(money(item.dailyIncome)) + '</b> · بازگشت سرمایه در <b>' + fmt.format(roi) + '</b> روز';
		}
		if (item.kind === 'missile') {
			return 'آسیب هر موشک <b>' + fmt.format(item.damage) + '</b> · رده <b>' + fmt.format(item.tier) + '</b>';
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
		var kinds = ['mine', 'missile', 'defense', 'tank'];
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

	function renderBattles() {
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
							'<span>تانک از دست رفته ' + fmt.format(battle.tanksLost) + '</span>' +
							'<span>' + esc(relTime(battle.at)) + '</span></div></div>'
						);
					})
					.join('') +
				'</div>'
			: '<div class="empty"><h3>هنوز نبردی ثبت نشده</h3><p>اولین حمله‌ات را از نقشه شروع کن؛ نتیجه همین‌جا با جزئیات رهگیری می‌آید.</p><button class="btn btn--primary" type="button" data-go="map">رفتن به نقشه</button></div>';

		panels.battles.innerHTML =
			'<div class="screen-head"><div><h1>نبردها</h1><p>آخرین ۲۰ نبرد تو، هم حمله‌ها و هم دفاع‌ها.</p></div></div>' + body;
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
			: '<div class="empty"><h3>هنوز کسی در جدول نیست</h3><p>اولین بازیکن بازی باش؛ با کد رفرال وارد شو و یک معدن طلا بخر.</p></div>';

		panels.board.innerHTML =
			'<div class="screen-head"><div><h1>رتبه‌ها</h1><p>۵۰ فرمانده ثروتمند بازی. ثروت شامل خزانه است، نه اموال.</p></div></div>' + body;
	}

	function renderTab(tab) {
		if (tab === 'command') renderCommand();
		else if (tab === 'map') renderMap();
		else if (tab === 'shop') renderShop();
		else if (tab === 'battles') renderBattles();
		else if (tab === 'board') renderBoard();
	}

	function hasData(tab) {
		if (tab === 'command') return !!state.me;
		if (tab === 'map') return !!state.countries;
		if (tab === 'shop') return !!state.shop;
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
		});
	}

	function fetchBoard() {
		return api('/leaderboard').then(function (data) {
			state.board = data.entries || [];
		});
	}

	function loadTab(tab, force) {
		if (!force && hasData(tab)) {
			renderTab(tab);
			return Promise.resolve();
		}
		panels[tab].innerHTML = skeletonPanel(tab);
		state.err[tab] = null;
		var job;
		if (tab === 'command') job = Promise.all([fetchMe(), fetchCountries().catch(function () {})]);
		else if (tab === 'map') job = fetchCountries();
		else if (tab === 'shop') job = fetchShop();
		else if (tab === 'battles') job = fetchBattles();
		else job = fetchBoard();
		return job.then(
			function () {
				renderTab(tab);
			},
			function (err) {
				if (isSessionError(err)) {
					logout();
					toast('نشست منقضی شد؛ دوباره با کد رفرال وارد شو.', 'error');
					return;
				}
				panels[tab].innerHTML = errorPanel(tab, errText(err));
			}
		);
	}
`;
