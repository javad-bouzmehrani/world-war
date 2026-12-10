/**
 * Browser script for the admin panel: code gate, overview stats, referral code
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
		codes: null,
		countries: null,
		filter: 'all',
		created: null,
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
		codes: document.getElementById('view-codes'),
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

	function copyText(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(
				function () {
					toast('کپی شد', 'ok');
				},
				function () {
					toast('مرورگر اجازه کپی نداد؛ متن را دستی انتخاب کن.', 'error');
				}
			);
			return;
		}
		toast('مرورگر کپی خودکار ندارد؛ متن را دستی انتخاب کن.', 'error');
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
			statCard('فرمانده‌ها', fmt.format(data.players), 'بازیکنی که کد زده') +
			statCard('کشورهای تصرف‌شده', fmt.format(data.owned_countries), 'از ' + fmt.format(data.countries) + ' کشور') +
			statCard('کدهای آزاد', fmt.format(data.open_referrals), 'آماده ارسال به دوستان') +
			statCard('کشورهای آزاد', fmt.format(data.countries - data.owned_countries), 'منتظر بازیکن') +
			statCard('نبردهای ثبت‌شده', fmt.format(data.battles), 'حمله و دفاع') +
			'</div>' +
			'<div class="card"><div class="section-head"><h2>کارهای رایج</h2></div>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-action="view" data-view="codes">ساخت کد دعوت</button>' +
			'<button class="btn btn--ghost" type="button" data-action="view" data-view="country">افزودن کشور</button>' +
			'<a class="btn btn--ghost" href="/">دیدن سایت بازی</a>' +
			'</div></div>';
	}

	function availableCountries() {
		return (state.countries || []).filter(function (country) {
			return !country.ownerId;
		});
	}

	function filteredCodes() {
		var codes = state.codes || [];
		if (state.filter === 'open') return codes.filter(function (c) { return !c.usedBy; });
		if (state.filter === 'used') return codes.filter(function (c) { return !!c.usedBy; });
		return codes;
	}

	function codeListHtml() {
		var codes = filteredCodes();
		if (!codes.length) {
			return '<div class="empty"><h3>' + (state.filter === 'all' ? 'هنوز کدی نساخته‌ای' : 'کدی با این وضعیت نیست') +
				'</h3><p>' + (state.filter === 'all'
					? 'یک کشور آزاد انتخاب کن و اولین کد دعوت را بساز؛ بعد لینکش را برای رفیقت بفرست.'
					: 'فیلتر را عوض کن تا کدهای دیگر را ببینی.') + '</p></div>';
		}
		return codes
			.map(function (code) {
				var absolute = window.location.origin + code.link;
				return (
					'<div class="code-row">' +
					'<div class="code-row__top"><div class="code-row__id">' +
					'<span class="row__flag" aria-hidden="true">' + esc(code.countryFlag || '🏳️') + '</span>' +
					'<div><div class="code-value">' + esc(code.code) + '</div>' +
					'<div class="code-row__meta"><span>' + esc(code.countryNameFa) + '</span>' +
					(code.note ? '<span>' + esc(code.note) + '</span>' : '') + '</div></div></div>' +
					'<div class="row__end">' +
					(code.usedBy ? '<span class="chip chip--warn">استفاده شده</span>' : '<span class="chip chip--ok">آزاد</span>') +
					'<button class="btn btn--sm btn--ghost" type="button" data-action="copy" data-copy="' + esc(absolute) + '">کپی لینک</button>' +
					'</div></div>' +
					'<div class="code-row__meta"><span>ساخته شده: ' + esc(when(code.createdAt)) + '</span>' +
					(code.usedAt ? '<span>استفاده: ' + esc(when(code.usedAt)) + '</span>' : '') + '</div></div>'
				);
			})
			.join('');
	}

	function createdAtBox() {
		if (!state.created) return '';
		var code = state.created;
		var absolute = window.location.origin + code.link;
		return (
			'<div class="result-box" role="status">' +
			'<div class="small">کد دعوت برای <b>' + esc(code.countryFlag || '') + ' ' + esc(code.countryNameFa) + '</b> ساخته شد:</div>' +
			'<div class="result-box__code">' + esc(code.code) + '</div>' +
			'<div class="result-box__link">' + esc(absolute) + '</div>' +
			'<div class="hero__actions">' +
			'<button class="btn btn--primary" type="button" data-action="copy" data-copy="' + esc(absolute) + '">کپی لینک دعوت</button>' +
			'<button class="btn btn--ghost" type="button" data-action="copy" data-copy="' + esc(code.code) + '">کپی کد</button>' +
			'<button class="btn btn--ghost" type="button" data-action="dismiss-created">بستن</button>' +
			'</div></div>'
		);
	}

	function renderCodes() {
		if (state.err.codes) {
			views.codes.innerHTML = errorPanel('codes', state.err.codes);
			return;
		}
		if (!state.codes) {
			views.codes.innerHTML = skeletonView();
			return;
		}
		var free = availableCountries();
		var options = free.length
			? free
					.map(function (country) {
						return '<option value="' + esc(country.id) + '">' + esc((country.flag ? country.flag + ' ' : '') + (country.nameFa || country.name)) + '</option>';
					})
					.join('')
			: '<option value="">کشور آزادی نمانده</option>';
		var all = (state.codes || []).length;
		var open = (state.codes || []).filter(function (c) { return !c.usedBy; }).length;
		views.codes.innerHTML =
			'<div class="card"><div class="section-head"><h2>ساخت کد دعوت</h2><span class="hint">' +
			fmt.format(free.length) + ' کشور آزاد</span></div>' +
			'<p class="small muted">هر کد یک کشور را به یک نفر می‌سپارد و یک‌بارمصرف است. لینک کد را برای رفیقت بفرست؛ او با همان لینک وارد می‌شود.</p>' +
			'<form id="code-form" class="form-grid" novalidate>' +
			'<div class="field span-2"><label for="code-country">کشور</label>' +
			'<select class="input" id="code-country"' + (free.length ? '' : ' disabled') + '>' + options + '</select></div>' +
			'<div class="field span-2"><label for="code-note">یادداشت (اختیاری)</label>' +
			'<input class="input" id="code-note" maxlength="120" placeholder="مثلاً برای علیرضا"></div>' +
			'<div class="span-2"><button class="btn btn--primary" type="submit" id="code-submit"' + (free.length ? '' : ' disabled') + '>ساخت کد</button></div>' +
			'</form></div>' +
			'<div id="code-result">' + createdAtBox() + '</div>' +
			'<div class="card"><div class="section-head"><h2>کدهای ساخته‌شده</h2><span class="hint num">' + fmt.format(all) + ' کد · ' + fmt.format(open) + ' آزاد</span></div>' +
			'<div class="filter-row" role="group" aria-label="فیلتر کدها">' +
			'<button class="seg" type="button" data-action="filter" data-filter="all" aria-pressed="' + (state.filter === 'all') + '">همه</button>' +
			'<button class="seg" type="button" data-action="filter" data-filter="open" aria-pressed="' + (state.filter === 'open') + '">آزاد</button>' +
			'<button class="seg" type="button" data-action="filter" data-filter="used" aria-pressed="' + (state.filter === 'used') + '">استفاده‌شده</button>' +
			'</div>' +
			'<div id="code-list">' + codeListHtml() + '</div></div>';
		bindCodeForm();
	}

	function bindCodeForm() {
		var form = document.getElementById('code-form');
		if (!form) return;
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			var select = document.getElementById('code-country');
			var note = document.getElementById('code-note');
			var button = document.getElementById('code-submit');
			var countryId = select ? select.value : '';
			if (!countryId) {
				toast('کشور آزادی برای کد زدن نیست.', 'error');
				return;
			}
			button.disabled = true;
			button.textContent = 'در حال ساخت…';
			api('/admin/referrals', {
				method: 'POST',
				body: { countryId: countryId, note: note && note.value.trim() ? note.value.trim() : undefined }
			})
				.then(function (code) {
					state.created = code;
					state.codes = null;
					toast('کد ساخته شد: ' + code.code, 'ok');
					return api('/admin/referrals').then(function (data) {
						state.codes = data.codes || [];
					});
				})
				.then(function () {
					renderCodes();
					var box = document.getElementById('code-result');
					if (box) box.scrollIntoView({ block: 'center' });
				})
				.catch(function (err) {
					if (isSessionError(err)) return logoutToLogin(errorText(err));
					toast(errorText(err), 'error');
					if (button) {
						button.disabled = false;
						button.textContent = 'ساخت کد';
					}
				});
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
			'<p class="small muted">کشور تازه بلافاصله روی نقشه می‌آید و می‌شود با کد دعوت به یک بازیکن داد.</p>' +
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
		if (view === 'codes') {
			renderCodes();
			if (state.codes && state.countries) return;
		}
		if (view === 'country') {
			renderCountry();
			if (state.countries) return;
		}

		var job;
		if (view === 'overview') job = api('/admin/overview').then(function (data) { state.overview = data; });
		else if (view === 'codes')
			job = Promise.all([
				api('/admin/referrals').then(function (data) { state.codes = data.codes || []; }),
				api('/countries').then(function (data) { state.countries = data.countries || []; })
			]);
		else job = api('/countries').then(function (data) { state.countries = data.countries || []; });

		job.then(
			function () {
				if (view === 'overview') renderOverview();
				else if (view === 'codes') renderCodes();
				else renderCountry();
			},
			function (err) {
				if (isSessionError(err)) return logoutToLogin(errorText(err));
				state.err[view] = errorText(err);
				if (view === 'overview') renderOverview();
				else if (view === 'codes') renderCodes();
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
		state.codes = null;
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
		if (action === 'copy') {
			copyText(node.getAttribute('data-copy') || '');
			return;
		}
		if (action === 'filter') {
			state.filter = node.getAttribute('data-filter');
			var segs = document.querySelectorAll('[data-action="filter"]');
			for (var i = 0; i < segs.length; i++) {
				segs[i].setAttribute('aria-pressed', segs[i].getAttribute('data-filter') === state.filter ? 'true' : 'false');
			}
			var list = document.getElementById('code-list');
			if (list) list.innerHTML = codeListHtml();
			return;
		}
		if (action === 'dismiss-created') {
			state.created = null;
			var box = document.getElementById('code-result');
			if (box) box.innerHTML = '';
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
