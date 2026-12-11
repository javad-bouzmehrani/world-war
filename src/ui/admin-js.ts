/**
 * Browser script for the admin panel: code gate, overview stats, new countries
 * creation with a shareable link, and adding countries to the map.
 */
export const ADMIN_JS = String.raw`
(function () {
	'use strict';

	var TOKEN_KEY = 'ww.admin';
	var fmt = new Intl.NumberFormat('en-US');
	var dateFmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

	var state = {
		token: null,
		view: 'overview',
		overview: null,
		countries: null,
		createdCountry: null,
		err: {},
		lastFocus: null
	};

	var loginWrap = document.getElementById('login-wrap');
	var shell = document.getElementById('admin-shell');
	var loginForm = document.getElementById('login-form');
	var codeInput = document.getElementById('admin-code');
	var loginError = document.getElementById('login-error');
	var loginBtn = document.getElementById('login-btn');
	var logoutBtn = document.getElementById('logout-btn');
	var showCode = document.getElementById('show-code');
	var toasts = document.getElementById('toasts');
	var views = {
		overview: document.getElementById('view-overview'),
		country: document.getElementById('view-country')
	};

	function esc(value) {
		return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
		});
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

	function when(unixSeconds) {
		if (!unixSeconds) return '—';
		return dateFmt.format(new Date(unixSeconds * 1000));
	}

	function isSessionError(err) {
		return !!err && (err.code === 'unauthorized' || err.code === 'forbidden');
	}

	function errorText(err) {
		if (!err) return 'مشکلی پیش آمد.';
		if (err.code === 'offline') return 'به سرور وصل نشدیم؛ اینترنت را چک کن.';
		if (isSessionError(err)) return 'کد مدیریت معتبر نیست یا نشست تمام شده.';
		if (err.code === 'conflict') return 'این مورد از قبل وجود دارد.';
		if (err.code === 'not_found') return 'پیدا نشد؛ کشور یا کد را چک کن.';
		if (err.code === 'bad_request' || err.code === 'invalid_json') return 'ورودی معتبر نیست؛ فیلدها را چک کن.';
		return err.message || 'مشکلی پیش آمد.';
	}

	function api(path, options) {
		options = options || {};
		var headers = {};
		if (options.body) headers['Content-Type'] = 'application/json';
		headers['Authorization'] = 'Bearer ' + (options.token || state.token || '');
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

	function statCard(label, value, hint) {
		return (
			'<div class="card stat-card"><div class="stat-card__label">' + esc(label) + '</div>' +
			'<div class="stat-card__value">' + esc(value) + '</div>' +
			(hint ? '<div class="stat-card__hint">' + esc(hint) + '</div>' : '') + '</div>'
		);
	}

	function errorPanel(view, message) {
		return (
			'<div class="empty" role="alert"><h3>داده‌ها نیامد</h3><p>' + esc(message) + '</p>' +
			'<button class="btn btn--primary" type="button" data-action="retry" data-view="' + esc(view) + '">تلاش دوباره</button></div>'
		);
	}

	function skeletonView() {
		var out = '<div class="stats-grid">';
		for (var i = 0; i < 3; i++) {
			out += '<div class="card stat-card"><div class="skeleton" style="height:11px;width:60%"></div>' +
				'<div class="skeleton" style="height:26px;width:40%;margin-top:12px"></div></div>';
		}
		out += '</div><div class="card"><div class="skeleton" style="height:14px;width:160px"></div>' +
			'<div class="skeleton" style="height:44px;width:100%;margin-top:16px"></div></div>';
		return out;
	}

	function renderOverview() {
		if (state.err.overview) {
			views.overview.innerHTML = errorPanel('overview', state.err.overview);
			return;
		}
		var data = state.overview;
		if (!data) {
			views.overview.innerHTML = skeletonView();
			return;
		}
		views.overview.innerHTML =
			'<div class="stats-grid">' +
			statCard('فرمانده‌ها', fmt.format(data.players), 'بازیکنی که وارد بازی شده') +
			statCard('حساب‌ها', fmt.format(data.accounts), 'حساب ساخته‌شده با گوگل') +
			statCard('کشورهای تصرف‌شده', fmt.format(data.owned_countries), 'از ' + fmt.format(data.countries) + ' کشور') +
			statCard('کشورهای آزاد', fmt.format(data.countries - data.owned_countries), 'منتظر بازیکن') +
			statCard('نبردهای ثبت‌شده', fmt.format(data.battles), 'حمله و دفاع') +
			'</div>' +
			'<div class="card"><div class="section-head"><h2>کارهای رایج</h2></div>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-action="view" data-view="country">افزودن کشور</button>' +
			'<a class="btn btn--ghost" href="/">دیدن سایت بازی</a>' +
			'</div></div>';
	}

	function availableCountries() {
		return (state.countries || []).filter(function (country) {
			return !country.ownerId;
		});
	}

	function renderCountry() {
		if (state.err.countries) {
			views.country.innerHTML = errorPanel('country', state.err.countries);
			return;
		}
		if (!state.countries) {
			views.country.innerHTML = skeletonView();
			return;
		}
		var created = state.createdCountry;
		views.country.innerHTML =
			(created
				? '<div class="result-box" role="status"><div class="small">کشور اضافه شد:</div>' +
					'<div class="code-value">' + esc((created.flag ? created.flag + ' ' : '') + created.nameFa) + '</div>' +
					'<div class="small muted">شناسه: ' + esc(created.id) + ' · نام لاتین: ' + esc(created.name) + '</div>' +
					'<div class="hero__actions"><button class="btn btn--ghost" type="button" data-action="dismiss-country">کشور بعدی</button>' +
					'<a class="btn btn--ghost" href="/">دیدن سایت</a></div></div>'
				: '') +
			'<div class="card"><div class="section-head"><h2>کشور جدید</h2><span class="hint num">' +
			fmt.format(state.countries.length) + ' کشور</span></div>' +
			'<p class="small muted">کشور تازه بلافاصله روی نقشه می‌آید و اولین بازیکن تازه‌وارد آن را برمی‌دارد.</p>' +
			'<form id="country-form" class="form-grid" novalidate>' +
			'<div class="field"><label for="c-name-fa">نام فارسی</label><input class="input" id="c-name-fa" maxlength="60" placeholder="مثلاً ایران" required></div>' +
			'<div class="field"><label for="c-name">نام لاتین</label><input class="input" id="c-name" maxlength="60" dir="ltr" placeholder="Iran" required></div>' +
			'<div class="field"><label for="c-flag">پرچم (ایموجی)</label><input class="input" id="c-flag" maxlength="8" placeholder="🇮🇷"></div>' +
			'<div class="field"><label for="c-id">شناسه (اختیاری)</label><input class="input" id="c-id" maxlength="40" dir="ltr" placeholder="iran"></div>' +
			'<div class="span-2"><button class="btn btn--primary" type="submit" id="country-submit">افزودن کشور</button></div>' +
			'</form></div>';
		bindCountryForm();
	}

	function bindCountryForm() {
		var form = document.getElementById('country-form');
		if (!form) return;
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			var nameFa = document.getElementById('c-name-fa');
			var name = document.getElementById('c-name');
			var flag = document.getElementById('c-flag');
			var id = document.getElementById('c-id');
			var button = document.getElementById('country-submit');
			var fa = nameFa.value.trim();
			var en = name.value.trim();
			if (!fa || !en) {
				toast('نام فارسی و لاتین لازم است.', 'error');
				(!fa ? nameFa : name).focus();
				return;
			}
			button.disabled = true;
			button.textContent = 'در حال افزودن…';
			var body = { name: en, nameFa: fa };
			if (flag.value.trim()) body.flag = flag.value.trim();
			if (id.value.trim()) body.id = id.value.trim();
			api('/admin/countries', { method: 'POST', body: body })
				.then(function (country) {
					state.createdCountry = country;
					state.countries = null;
					state.overview = null;
					toast('کشور اضافه شد: ' + country.nameFa, 'ok');
					return api('/countries').then(function (data) {
						state.countries = data.countries || [];
					});
				})
				.then(function () {
					renderCountry();
					renderOverview();
				})
				.catch(function (err) {
					if (isSessionError(err)) return logoutToLogin(errorText(err));
					toast(errorText(err), 'error');
					if (button) {
						button.disabled = false;
						button.textContent = 'افزودن کشور';
					}
				});
		});
	}

	function loadView(view) {
		state.view = view;
		state.err[view] = null;
		var segs = document.querySelectorAll('[data-action="view"]');
		for (var i = 0; i < segs.length; i++) {
			var isCurrent = segs[i].getAttribute('data-view') === view;
			segs[i].setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
		}
		Object.keys(views).forEach(function (name) {
			views[name].hidden = name !== view;
		});

		if (view === 'overview') {
			renderOverview();
			if (state.overview) return;
		}
		if (view === 'country') {
			renderCountry();
			if (state.countries) return;
		}

		var job;
		if (view === 'overview') job = api('/admin/overview').then(function (data) { state.overview = data; });
		else job = api('/countries').then(function (data) { state.countries = data.countries || []; });

		job.then(
			function () {
				if (view === 'overview') renderOverview();
				else renderCountry();
			},
			function (err) {
				if (isSessionError(err)) return logoutToLogin(errorText(err));
				state.err[view] = errorText(err);
				if (view === 'overview') renderOverview();
				else renderCountry();
			}
		);
	}

	function showPanel() {
		loginWrap.hidden = true;
		shell.hidden = false;
		logoutBtn.hidden = false;
		loadView(state.view);
	}

	function logoutToLogin(message) {
		state.token = null;
		state.overview = null;
		state.countries = null;
		localStorage.removeItem(TOKEN_KEY);
		shell.hidden = true;
		logoutBtn.hidden = true;
		loginWrap.hidden = false;
		if (message) {
			loginError.textContent = message;
			toast(message, 'error');
		}
		codeInput.value = '';
		codeInput.focus();
	}

	loginForm.addEventListener('submit', function (event) {
		event.preventDefault();
		var code = codeInput.value.trim();
		loginError.textContent = '';
		if (!code) {
			loginError.textContent = 'کد مدیریت را وارد کن.';
			codeInput.focus();
			return;
		}
		loginBtn.disabled = true;
		loginBtn.textContent = 'در حال بررسی…';
		api('/admin/overview', { token: code }).then(
			function (data) {
				state.token = code;
				state.overview = data;
				localStorage.setItem(TOKEN_KEY, code);
				loginBtn.disabled = false;
				loginBtn.textContent = 'ورود به پنل';
				codeInput.value = '';
				showPanel();
				toast('خوش آمدی؛ پنل باز شد.', 'ok');
			},
			function (err) {
				loginBtn.disabled = false;
				loginBtn.textContent = 'ورود به پنل';
				loginError.textContent = isSessionError(err) ? 'این کد معتبر نیست.' : errorText(err);
				codeInput.setAttribute('aria-invalid', 'true');
				codeInput.focus();
			}
		);
	});

	codeInput.addEventListener('input', function () {
		codeInput.setAttribute('aria-invalid', 'false');
		loginError.textContent = '';
	});

	showCode.addEventListener('click', function () {
		var showing = codeInput.type === 'text';
		codeInput.type = showing ? 'password' : 'text';
		showCode.setAttribute('aria-pressed', showing ? 'false' : 'true');
		showCode.setAttribute('aria-label', showing ? 'نمایش کد' : 'پنهان کردن کد');
		codeInput.focus();
	});

	logoutBtn.addEventListener('click', function () {
		if (window.confirm('از پنل خارج می‌شوی؟')) logoutToLogin('از پنل خارج شدی.');
	});

	document.addEventListener('click', function (event) {
		var node = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
		if (!node) return;
		var action = node.getAttribute('data-action');
		if (action === 'view') {
			loadView(node.getAttribute('data-view'));
			window.scrollTo({ top: 0 });
			return;
		}
		if (action === 'retry') {
			loadView(node.getAttribute('data-view') || state.view);
			return;
		}
		if (action === 'dismiss-country') {
			state.createdCountry = null;
			renderCountry();
			return;
		}
	});

	function init() {
		var saved = localStorage.getItem(TOKEN_KEY);
		if (!saved) {
			codeInput.focus();
			return;
		}
		state.token = saved;
		showPanel();
	}

	init();
})();
`;
