/**
 * Core of the game client: state, API calls, the money clock and the join gate.
 * Concatenated with the view and action fragments into one IIFE by app-js.ts.
 */
export const APP_JS_CORE = String.raw`
	var TOKEN_KEY = 'ww.token';
	var NAME_KEY = 'ww.name';
	var DAY_SECONDS = 86400;
	var fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
	var fmt1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
	var REF_PATTERN = /^[A-Z0-9-]{4,32}$/;
	var NAME_PATTERN = /^[\p{L}\p{N} ._-]{2,24}$/u;

	var KIND_LABELS = { mine: 'معادن', farm: 'مزرعه‌ها', missile: 'موشک‌ها', defense: 'پدافند', tank: 'تانک' };
	var KIND_HINTS = {
		mine: 'معدن هر روز سنگ خودش را به انبار می‌ریزد؛ بعد یا خام می‌فروشی یا در کارخانه تبدیل می‌کنی.',
		farm: 'مزرعه هر روز محصولش را به انبار می‌دهد؛ فقط برنجِ سفرهٔ مردم پول می‌سازد.',
		missile: 'هر موشک در حمله یک‌بار مصرف می‌شود.',
		defense: 'پدافند فقط موشک هم‌رده یا پایین‌تر را رهگیری می‌کند.',
		tank: 'تانک، آسیب ورودی را جذب می‌کند و بعد نابود می‌شود.'
	};

	var ERROR_TEXT = {
		offline: 'اتصال برقرار نشد. اینترنت را چک کن و دوباره بزن.',
		bad_request: 'ورودی معتبر نیست؛ فیلدها را چک کن.',
		unauthorized: 'نشست تمام شد. با کد رفرال دوباره وارد شو.',
		forbidden: 'اجازه این کار را نداری.',
		not_found: 'پیدا نشد. صفحه را تازه کن.',
		conflict: 'این کار قبلاً انجام شده.',
		insufficient_funds: 'پول کافی نداری. اول یک معدن بخر تا درآمد بسازی.',
		insufficient_inventory: 'موشک کافی نداری. از بازار موشک بخر.',
		internal_error: 'سرور مشکلی داشت؛ یک‌بار دیگر بزن.'
	};

	var state = {
		token: null,
		me: null,
		shop: null,
		countries: null,
		battles: null,
		missiles: null,
		warTimer: null,
		board: null,
		log: null,
		factories: null,
		tab: 'command',
		err: {},
		shopKind: 'mine',
		qty: {},
		moneyBase: 0,
		moneyAt: 0,
		/** Server clock minus this device's clock, in seconds: strikes fly by it. */
		clockOffset: 0,
		cooldownUntil: 0,
		mapQuery: '',
		attack: { country: null, target: null, itemId: null, qty: 1, result: null, busy: false },
		globeFocus: null,
		lastFocus: null,
		govTab: 'parliament',
		indTab: 'market',
		parliament: null,
		blocs: null,
		peace: null,
		market: null,
		lines: null,
		factories: null,
		techs: null,
		tradeQty: {},
		tradeSel: 'oil',
		tradeSide: 'buy',
		tradeMode: 'sea',
		peaceForm: { target: '', reparations: 0, tributePerDay: 0, tributeDays: 0, keepProvinces: false },
		cyber: { target: '', busy: false, result: null },
		cyberOps: [],
		provincePicker: [],
		bank: null,
		marketQuotes: null,
		people: null,
		warTab: 'front',
		warForm: { country: '', province: '' },
		ground: null,
		events: null,
		news: null,
		diplomacy: null,
		economy: null
	};

	var panels = {
		command: document.getElementById('panel-command'),
		map: document.getElementById('panel-map'),
		shop: document.getElementById('panel-shop'),
		state: document.getElementById('panel-state'),
		industry: document.getElementById('panel-industry'),
		events: document.getElementById('panel-events'),
		war: document.getElementById('panel-war'),
		board: document.getElementById('panel-board'),
		store: document.getElementById('panel-store'),
		factories: document.getElementById('panel-factories'),
		log: document.getElementById('panel-log')
	};

	var gate = document.getElementById('gate');
	var shell = document.getElementById('shell');
	var tabbar = document.getElementById('tabbar');
	var wallet = document.getElementById('wallet');
	var overlay = document.getElementById('overlay');
	var toasts = document.getElementById('toasts');
	var refreshBtn = document.getElementById('refresh-btn');
	var joinForm = document.getElementById('join-form');
	var refInput = document.getElementById('referral');
	var nameInput = document.getElementById('player-name');
	var joinBtn = document.getElementById('join-btn');
	var joinError = document.getElementById('join-error');

	function esc(value) {
		return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
		});
	}

	function money(value) {
		return '$' + fmt.format(Math.max(0, Math.floor(value || 0)));
	}

	function compact(value) {
		var n = Math.max(0, Math.floor(value || 0));
		if (n >= 1e9) return fmt1.format(n / 1e9) + ' میلیارد';
		if (n >= 1e6) return fmt1.format(n / 1e6) + ' میلیون';
		if (n >= 1e3) return fmt1.format(n / 1e3) + ' هزار';
		return fmt.format(n);
	}

	function percent(current, total) {
		if (!total) return 100;
		return Math.max(0, Math.min(100, Math.round((current / total) * 100)));
	}

	function relTime(unixSeconds) {
		var diff = Math.floor(Date.now() / 1000) - unixSeconds;
		if (diff < 60) return 'همین حالا';
		if (diff < 3600) return fmt.format(Math.floor(diff / 60)) + ' دقیقه پیش';
		if (diff < 86400) return fmt.format(Math.floor(diff / 3600)) + ' ساعت پیش';
		return fmt.format(Math.floor(diff / 86400)) + ' روز پیش';
	}

	function toast(message, kind) {
		var node = document.createElement('div');
		node.className = 'toast' + (kind === 'ok' ? ' toast--ok' : kind === 'error' ? ' toast--error' : '');
		node.textContent = message;
		toasts.appendChild(node);
		setTimeout(function () {
			node.remove();
		}, 4200);
	}

	function errText(err) {
		if (!err) return 'مشکلی پیش آمد.';
		if (err.code === 'too_many_requests') {
			return 'هر ۳۰ ثانیه یک حمله. ' + fmt.format(Math.max(1, err.retryAfterSeconds || 0)) + ' ثانیه صبر کن.';
		}
		if (err.status === 0 || err.code === 'offline') return ERROR_TEXT.offline;
		// A conflict says exactly what went wrong on the server (the request is
		// already taken, the route cannot carry the load); show that, not a guess.
		if (err.message && /[\u0600-\u06FF]/.test(err.message)) return err.message;
		return ERROR_TEXT[err.code] || err.message || 'مشکلی پیش آمد.';
	}

	function isSessionError(err) {
		return !!err && (err.code === 'unauthorized' || err.code === 'forbidden');
	}

	function api(path, options) {
		options = options || {};
		var headers = {};
		if (options.body) headers['Content-Type'] = 'application/json';
		if (state.token) headers['Authorization'] = 'Bearer ' + state.token;
		if (options.idempotency) headers['Idempotency-Key'] = options.idempotency;
		return fetch('/api' + path, {
			method: options.method || 'GET',
			headers: headers,
			body: options.body ? JSON.stringify(options.body) : undefined
		}).then(
			function (res) {
				return res
					.json()
					.catch(function () {
						return null;
					})
					.then(function (data) {
						if (res.ok) return data;
						var payload = (data && data.error) || {};
						var error = new Error(payload.message || 'request failed');
						error.code = payload.code || 'error';
						error.status = res.status;
						error.retryAfterSeconds =
							payload.retryAfterSeconds || (payload.details && payload.details.retryAfterSeconds) || 0;
						throw error;
					});
			},
			function () {
				var offline = new Error('offline');
				offline.code = 'offline';
				offline.status = 0;
				throw offline;
			}
		);
	}

	function newKey() {
		if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
		return 'k-' + Date.now() + '-' + Math.random().toString(16).slice(2);
	}

	function currentMoney() {
		if (!state.me) return 0;
		var rate = (state.me.incomePerDay || 0) / DAY_SECONDS;
		return state.moneyBase + rate * Math.max(0, serverNow() - state.moneyAt);
	}

	function syncClock(me) {
		state.me = me;
		if (me && me.now) state.clockOffset = me.now - Date.now() / 1000;
		state.moneyBase = me.money || 0;
		state.moneyAt = me.now || Math.floor(Date.now() / 1000);
		paintMoney();
		paintClock();
		var rate = document.getElementById('hud-rate');
		if (rate) {
			var daily = me.incomePerDay || 0;
			rate.hidden = !daily;
			rate.textContent = daily ? 'روزی ' + money(daily) : '';
		}
	}

	function paintMoney() {
		var nodes = document.querySelectorAll('[data-live-money]');
		var text = money(currentMoney());
		for (var i = 0; i < nodes.length; i++) nodes[i].textContent = text;
	}

	/** The server's clock: every strike time in the game is measured in it. */
	function serverNow() {
		return Date.now() / 1000 + (state.clockOffset || 0);
	}

	/** How well this device's clock matches the server, in plain words. */
	function clockNote() {
		var drift = Math.round(Math.abs(state.clockOffset || 0));
		if (!state.me || !state.me.now) return 'ساعت سرور';
		if (drift < 3) return 'ساعت سرور · همگام';
		return 'ساعت سرور · اختلاف ' + fmt.format(drift) + ' ثانیه با گوشی';
	}

	/** Tehran time on the server's clock, refreshed once a second. */
	function paintClock() {
		var nodes = document.querySelectorAll('[data-live-clock], #hud-clock');
		var on = !!(state.me && state.me.now);
		var time = on ? new Date(serverNow() * 1000) : null;
		var text = on ? time.toLocaleTimeString('en-GB', { timeZone: 'Asia/Tehran', hour12: false }) : '—';
		var note = clockNote();
		for (var i = 0; i < nodes.length; i++) {
			nodes[i].textContent = text;
			nodes[i].title = note;
			if (nodes[i].id === 'hud-clock') nodes[i].hidden = !on;
		}
	}

	function startClock() {
		paintClock();
		window.setInterval(function () {
			paintClock();
			if (state.me) paintMoney();
		}, 1000);
	}

	/* ---------- more sheet (desks that do not fit the five-slot dock) ---------- */

	var MORE_TABS = { store: true, factories: true, log: true, state: true, industry: true, events: true, board: true };

	function openMore() {
		var sheetEl = document.getElementById('more-sheet');
		if (!sheetEl || !sheetEl.hidden) return;
		var me = state.me;
		if (me) {
			var nameNode = document.getElementById('more-name');
			if (nameNode) nameNode.textContent = me.name;
			var metaNode = document.getElementById('more-meta');
			if (metaNode) {
				metaNode.textContent =
					money(me.incomePerDay || 0) + ' در روز · ' + fmt.format((me.countries || []).length) + ' کشور';
			}
		}
		state.moreReturn = document.activeElement;
		sheetEl.hidden = false;
		var scrim = document.getElementById('more-scrim');
		if (scrim) scrim.hidden = false;
		var btn = document.getElementById('dock-more');
		if (btn) btn.setAttribute('aria-expanded', 'true');
		document.body.style.overflow = 'hidden';
		var first = sheetEl.querySelector('button');
		if (first) first.focus({ preventScroll: true });
	}

	function closeMore(restoreFocus) {
		var sheetEl = document.getElementById('more-sheet');
		if (!sheetEl || sheetEl.hidden) return;
		sheetEl.hidden = true;
		var scrim = document.getElementById('more-scrim');
		if (scrim) scrim.hidden = true;
		var btn = document.getElementById('dock-more');
		if (btn) btn.setAttribute('aria-expanded', 'false');
		document.body.style.overflow = '';
		if (restoreFocus && btn) btn.focus({ preventScroll: true });
	}

	function toggleMore() {
		var sheetEl = document.getElementById('more-sheet');
		if (!sheetEl) return;
		if (sheetEl.hidden) openMore();
		else closeMore(true);
	}

	function cooldownLeft() {
		return Math.max(0, Math.ceil((state.cooldownUntil - Date.now()) / 1000));
	}

	function setFootJoin(visible) {
		var link = document.getElementById('foot-join');
		if (link) link.hidden = !visible;
	}

	function showGate() {
		gate.hidden = false;
		shell.hidden = true;
		tabbar.hidden = true;
		wallet.hidden = true;
		refreshBtn.hidden = true;
		setFootJoin(true);
		var saved = localStorage.getItem(NAME_KEY);
		if (saved && !nameInput.value) nameInput.value = saved;
		loadHeadline();
	}

	function showShell() {
		gate.hidden = true;
		shell.hidden = false;
		tabbar.hidden = false;
		wallet.hidden = false;
		refreshBtn.hidden = false;
		setFootJoin(false);
	}

	function setFieldError(input, errorNode, message) {
		input.setAttribute('aria-invalid', message ? 'true' : 'false');
		errorNode.textContent = message || '';
	}

	joinForm.addEventListener('submit', function (event) {
		event.preventDefault();
		var code = refInput.value.trim().toUpperCase();
		var name = nameInput.value.trim();
		var codeError = !code
			? 'کد رفرال را وارد کن.'
			: !REF_PATTERN.test(code)
				? 'کد باید ۴ تا ۳۲ کاراکتر و فقط حروف و رقم باشد.'
				: '';
		var nameError = !name
			? 'نام فرمانده را بنویس.'
			: !NAME_PATTERN.test(name)
				? '۲ تا ۲۴ کاراکتر؛ حروف، رقم، فاصله، نقطه یا خط تیره.'
				: '';
		setFieldError(refInput, document.getElementById('referral-error'), codeError);
		setFieldError(nameInput, document.getElementById('name-error'), nameError);
		joinError.hidden = true;
		if (codeError || nameError) {
			(codeError ? refInput : nameInput).focus();
			return;
		}
		joinBtn.disabled = true;
		joinBtn.textContent = 'در حال ورود…';
		api('/players', { method: 'POST', body: { referralCode: code, name: name } }).then(
			function (data) {
				state.token = data.token;
				localStorage.setItem(TOKEN_KEY, data.token);
				localStorage.setItem(NAME_KEY, name);
				syncClock(data.player);
				showShell();
				state.tab = 'command';
				selectTab('command');
				loadTab('command', true);
				toast('خوش آمدی ' + data.player.name + ' · کشورت: ' + data.country.nameFa, 'ok');
			},
			function (err) {
				joinError.hidden = false;
				joinError.textContent =
					err.code === 'conflict'
						? 'این کد رفرال قبلاً استفاده شده. از فرمانده یک کد تازه بگیر.'
						: err.code === 'not_found'
							? 'کد رفرال پیدا نشد. حروف و ارقام را چک کن یا از فرمانده کد تازه بگیر.'
							: errText(err);
				joinBtn.disabled = false;
				joinBtn.textContent = 'ورود با کد رفرال';
			}
		);
	});

	refInput.addEventListener('input', function () {
		var el = refInput;
		var clean = el.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
		if (el.value !== clean) el.value = clean;
		setFieldError(el, document.getElementById('referral-error'), '');
	});

	nameInput.addEventListener('input', function () {
		setFieldError(nameInput, document.getElementById('name-error'), '');
	});

	var liveHeadline = '';
	var liveWorld = '';

	function renderLive() {
		var line = document.getElementById('gate-live');
		var text = document.getElementById('gate-live-text');
		if (!line || !text) return;
		var value = liveHeadline || liveWorld;
		if (!value) {
			line.hidden = true;
			return;
		}
		text.textContent = value;
		line.hidden = false;
	}

	function loadFrontline() {
		api('/countries').then(
			function (data) {
				var list = data.countries || [];
				var owned = 0;
				for (var i = 0; i < list.length; i++) if (list[i].ownerId) owned++;
				document.getElementById('front-owned').textContent = fmt.format(owned);
				document.getElementById('front-free').textContent = fmt.format(list.length - owned);
				liveWorld = owned
					? fmt.format(list.length) + ' کشور روی نقشه · ' + fmt.format(owned) + ' تصرف‌شده · ' + fmt.format(list.length - owned) + ' آزاد'
					: fmt.format(list.length) + ' کشور آزاد و آمادهٔ تصرف';
				renderLive();
			},
			function () {
				document.getElementById('front-owned').textContent = '—';
				document.getElementById('front-free').textContent = '—';
			}
		);
		api('/leaderboard').then(
			function (data) {
				document.getElementById('front-players').textContent = fmt.format((data.entries || []).length);
			},
			function () {
				document.getElementById('front-players').textContent = '—';
			}
		);
	}

	function loadHeadline() {
		var line = document.getElementById('gate-live');
		var text = document.getElementById('gate-live-text');
			if (!line || !text) return;
			api('/news').then(
				function (data) {
					var list = (data && data.news) || [];
					var top = list[0];
					if (!top || !top.titleFa) {
						renderLive();
						return;
					}
					var where = top.scope === 'country' && top.countryName ? ' — ' + top.countryName : ' — جهان';
					liveHeadline = top.titleFa + where;
					renderLive();
				},
				function () {
					renderLive();
				}
			);
		}

	function selectTab(name) {
		state.tab = name;
		var tabs = tabbar.querySelectorAll('[role="tab"]');
		for (var i = 0; i < tabs.length; i++) {
			var isCurrent = tabs[i].getAttribute('data-tab') === name;
			tabs[i].setAttribute('aria-selected', isCurrent ? 'true' : 'false');
			tabs[i].tabIndex = isCurrent ? 0 : -1;
		}
		var moreBtn = document.getElementById('dock-more');
		if (moreBtn) {
			if (MORE_TABS[name]) moreBtn.setAttribute('aria-current', 'page');
			else moreBtn.removeAttribute('aria-current');
		}
		closeMore(false);
		Object.keys(panels).forEach(function (key) {
			panels[key].hidden = key !== name;
		});
		var focus = document.activeElement;
		if (focus && focus.closest && focus.closest('#more-sheet') && panels[name]) {
			panels[name].focus({ preventScroll: true });
		}
	}

	function logout() {
		state.token = null;
		state.me = null;
		state.countries = null;
		state.battles = null;
		state.board = null;
		state.err = {};
		localStorage.removeItem(TOKEN_KEY);
		showGate();
		toast('از حساب خارج شدی. با کد رفرال دوباره وارد شو.');
		window.scrollTo({ top: 0 });
	}
`;
