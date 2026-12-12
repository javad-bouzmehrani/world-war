/**
 * Core of the game client: state, API calls, the money clock and the join gate.
 * Concatenated with the view and action fragments into one IIFE by app-js.ts.
 */
export const APP_JS_CORE = String.raw`
	var DAY_SECONDS = 86400;
	var fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
	var fmt1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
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
		unauthorized: 'نشست تمام شد. دوباره وارد شو.',
		forbidden: 'اجازه این کار را نداری.',
		not_found: 'پیدا نشد. صفحه را تازه کن.',
		conflict: 'این کار قبلاً انجام شده.',
		insufficient_funds: 'پول کافی نداری. اول یک معدن بخر تا درآمد بسازی.',
		insufficient_inventory: 'موشک کافی نداری. از بازار موشک بخر.',
		internal_error: 'سرور مشکلی داشت؛ یک‌بار دیگر بزن.',
		db_not_migrated: 'دیتابیس بازی به‌روز نشده است؛ باید مهاجرت‌های D1 اجرا شوند.'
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
		wheelPick: null,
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
		demands: null,
		market: null,
		lines: null,
		factories: null,
		techs: null,
		tradeQty: {},
		tradeSel: 'oil',
		tradeSide: 'buy',
		tradeMode: 'sea',
		demandForm: { target: '', moneyPerDay: 0, oilPerDay: 0, days: 7 },
		cyber: { target: '', busy: false, result: null },
		cyberOps: [],
		provincePicker: [],
		bank: null,
		marketQuotes: null,
		people: null,
		warTab: 'front',
		warForm: { country: '', province: '' },
		globeSpin: 0,
		declarations: null,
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
		log: document.getElementById('panel-log')
	};

	var gate = document.getElementById('gate');
	var shell = document.getElementById('shell');
	var tabbar = document.getElementById('tabbar');
	var wallet = document.getElementById('wallet');
	var overlay = document.getElementById('overlay');
	var toasts = document.getElementById('toasts');
	var refreshBtn = document.getElementById('refresh-btn');
	var gateCard = document.getElementById('gate-card');
	var gateAlert = document.getElementById('gate-alert');
	var passwordForm = document.getElementById('password-form');
	var loginEmail = document.getElementById('login-email');
	var loginPassword = document.getElementById('login-password');
	var loginBtn = document.getElementById('login-btn');
	var loginError = document.getElementById('login-error');
	var setupForm = document.getElementById('setup-form');
	var setupName = document.getElementById('setup-name');
	var setupPassword = document.getElementById('setup-password');
	var setupConfirm = document.getElementById('setup-confirm');
	var setupBtn = document.getElementById('setup-btn');
	var setupError = document.getElementById('setup-error');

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
		// A bare 500 names the route it happened on, so a screenshot of the toast
		// says which request to look at instead of only "something went wrong".
		if (err.code === 'internal_error' && err.path) {
			return ERROR_TEXT.internal_error + ' (کد: ' + err.path + ')';
		}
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
						error.path = path;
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
		var rate = netPerDay(state.me) / DAY_SECONDS;
		return Math.max(0, state.moneyBase + rate * Math.max(0, serverNow() - state.moneyAt));
	}

	/** What the treasury actually gains in a day, after upkeep and interest. */
	function netPerDay(me) {
		if (!me) return 0;
		return typeof me.netPerDay === 'number' ? me.netPerDay : me.incomePerDay || 0;
	}

	function hourlyIncome(me) {
		return Math.round(netPerDay(me) / 24);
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
			var hourly = hourlyIncome(me);
			rate.hidden = !hourly;
			rate.textContent = hourly ? 'ساعتی ' + money(hourly) : '';
		}
		var trust = document.getElementById('hud-trust');
		if (trust) {
			var mark = typeof me.trust === 'number' ? me.trust : null;
			trust.hidden = mark === null;
			trust.textContent = mark === null ? '' : 'اعتماد ' + fmt.format(mark);
			trust.className =
				'hud__trust' +
				(mark === null ? '' : mark >= 120 ? ' is-trusted' : mark >= 60 ? ' is-warm' : mark <= -20 ? ' is-hostile' : ' is-cool');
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

	var MORE_TABS = { store: true, log: true, state: true, industry: true, events: true, board: true };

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
		document.getElementById('lobby').hidden = true;
		shell.hidden = true;
		tabbar.hidden = true;
		wallet.hidden = true;
		refreshBtn.hidden = true;
		var roomsBtn = document.getElementById('rooms-btn');
		if (roomsBtn) roomsBtn.hidden = true;
		stopGameChat();
		setFootJoin(true);
		loadHeadline();
	}

	function showShell() {
		gate.hidden = true;
		document.getElementById('lobby').hidden = true;
		shell.hidden = false;
		tabbar.hidden = false;
		wallet.hidden = false;
		refreshBtn.hidden = false;
		var roomsBtn = document.getElementById('rooms-btn');
		if (roomsBtn) roomsBtn.hidden = false;
		setFootJoin(false);
	}

	function setFieldError(input, errorNode, message) {
		input.setAttribute('aria-invalid', message ? 'true' : 'false');
		errorNode.textContent = message || '';
	}

	function gateMessage(node, message) {
		node.hidden = !message;
		node.textContent = message || '';
	}

	function authErrorText(code) {
		if (code === 'cancelled') return 'ورود با گوگل لغو شد؛ هر وقت خواستی دوباره بزن.';
		if (code === 'state') return 'لینک ورود منقضی شده بود؛ یک‌بار دیگر روی «ورود با گوگل» بزن.';
		if (code === 'conflict') return 'این ایمیل قبلاً با روش دیگری ثبت شده است. با همان روش وارد شو.';
		return 'ورود با گوگل کامل نشد؛ یک‌بار دیگر امتحان کن.';
	}

	/** Signed in: the rooms page, and from there the lobby or a running game. */
	function enterGame(data) {
		if (data && data.token) state.token = data.token;
		syncClock(data && data.player);
		openLobby(data && data.player ? resumeGame : null);
	}

	function passwordError(value) {
		if (value.length < 8) return 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
		if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'رمز عبور باید هم حرف و هم رقم داشته باشد.';
		return '';
	}

	/** Google sent back a one-time ticket: ask for the commander name and a password. */
	function showSetup(ticket) {
		state.setupTicket = ticket;
		gateCard.hidden = true;
		setupForm.hidden = false;
		if (!setupName.value) setupName.value = localStorage.getItem('ww.lastName') || '';
		setupName.focus();
	}

	passwordForm.addEventListener('submit', function (event) {
		event.preventDefault();
		var email = loginEmail.value.trim();
		var password = loginPassword.value;
		gateMessage(loginError, '');
		if (!email || !password) {
			gateMessage(loginError, 'ایمیل و رمز عبور را بنویس.');
			return;
		}
		loginBtn.disabled = true;
		loginBtn.textContent = 'در حال ورود…';
		api('/auth/password', { method: 'POST', body: { email: email, password: password } }).then(
			function (data) {
				loginBtn.disabled = false;
				loginBtn.textContent = 'ورود';
				loginPassword.value = '';
				enterGame(data);
			},
			function (err) {
				loginBtn.disabled = false;
				loginBtn.textContent = 'ورود';
				gateMessage(loginError, err.code === 'unauthorized' ? 'ایمیل یا رمز عبور درست نیست.' : errText(err));
			}
		);
	});

	setupForm.addEventListener('submit', function (event) {
		event.preventDefault();
		var name = setupName.value.trim();
		var password = setupPassword.value;
		var confirm = setupConfirm.value;
		var nameError = !name
			? 'نام فرمانده را بنویس.'
			: !NAME_PATTERN.test(name)
				? '۲ تا ۲۴ کاراکتر؛ حروف، رقم، فاصله، نقطه یا خط تیره.'
				: '';
		var passError = passwordError(password);
		var confirmError = !confirm ? 'رمز را یک‌بار دیگر بنویس.' : confirm !== password ? 'تکرار رمز با رمز یکی نیست.' : '';
		setFieldError(setupName, document.getElementById('setup-name-error'), nameError);
		setFieldError(setupPassword, document.getElementById('setup-password-error'), passError);
		setFieldError(setupConfirm, document.getElementById('setup-confirm-error'), confirmError);
		gateMessage(setupError, '');
		if (nameError || passError || confirmError) {
			(nameError ? setupName : passError ? setupPassword : setupConfirm).focus();
			return;
		}
		setupBtn.disabled = true;
		setupBtn.textContent = 'در حال ساخت حساب…';
		api('/auth/complete', { method: 'POST', body: { ticket: state.setupTicket, password: password, name: name } }).then(
			function (data) {
				setupBtn.disabled = false;
				setupBtn.textContent = 'ساخت حساب و ورود';
				localStorage.setItem('ww.lastName', name);
				enterGame(data);
			},
			function (err) {
				setupBtn.disabled = false;
				setupBtn.textContent = 'ساخت حساب و ورود';
				gateMessage(setupError, errText(err));
			}
		);
	});

	setupName.addEventListener('input', function () {
		setFieldError(setupName, document.getElementById('setup-name-error'), '');
	});

	setupPassword.addEventListener('input', function () {
		setFieldError(setupPassword, document.getElementById('setup-password-error'), '');
	});

	setupConfirm.addEventListener('input', function () {
		setFieldError(setupConfirm, document.getElementById('setup-confirm-error'), '');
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
		api('/auth/logout', { method: 'POST' }).then(function () {}, function () {});
		showGate();
		toast('از حساب خارج شدی. با گوگل یا رمز عبورت دوباره وارد شو.');
		window.scrollTo({ top: 0 });
	}
`;
