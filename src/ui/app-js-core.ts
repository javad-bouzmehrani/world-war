/**
 * Core of the client: the state the globe draws from, the API calls, and the
 * join gate. Concatenated with the globe fragment into one IIFE by app-js.ts.
 */
export const APP_JS_CORE = String.raw`
var STATE = {
	me: null,
	countries: [],
	byId: {},
	geometry: null,
	world: null,
	signedIn: false
};

var ERROR_TEXT = {
	unauthorized: 'برای این کار باید وارد شوی',
	conflict: 'این کشور همین حالا مالک پیدا کرد',
	bad_request: 'اطلاعات کامل نیست',
	google: 'ورود با گوگل انجام نشد',
	offline: 'به سرور وصل نشدم، دوباره بزن'
};

function el(id) { return document.getElementById(id); }

function message(error) {
	var code = error && error.code ? error.code : '';
	if (error && error.message && !ERROR_TEXT[code]) return error.message;
	return ERROR_TEXT[code] || 'یک مشکل پیش آمد، دوباره بزن';
}

function api(path, options) {
	var opts = options || {};
	var init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
	if (opts.body !== undefined) {
		init.headers['content-type'] = 'application/json';
		init.body = JSON.stringify(opts.body);
	}
	return fetch(path, init).then(function (response) {
		return response.json().catch(function () { return {}; }).then(function (body) {
			if (!response.ok) {
				var err = new Error(body && body.message ? body.message : 'request failed');
				err.code = body && body.error ? body.error : '';
				err.status = response.status;
				throw err;
			}
			return body;
		});
	}, function () {
		var err = new Error(ERROR_TEXT.offline);
		err.code = 'offline';
		throw err;
	});
}

var toastTimer = 0;
function toast(text) {
	var node = el('toast');
	if (!node) return;
	node.textContent = text;
	node.hidden = false;
	clearTimeout(toastTimer);
	toastTimer = setTimeout(function () { node.hidden = true; }, 2600);
}

function setAlert(node, text) {
	if (!node) return;
	if (!text) { node.hidden = true; node.textContent = ''; return; }
	node.hidden = false;
	node.textContent = text;
}

function showGate() {
	STATE.signedIn = false;
	el('gate').hidden = false;
	el('world').hidden = true;
}

function showWorld() {
	STATE.signedIn = true;
	el('gate').hidden = true;
	el('world').hidden = false;
	if (typeof enterGlobe === 'function') enterGlobe();
}

function renderMe() {
	var node = el('me-name');
	if (!node) return;
	node.textContent = STATE.me ? STATE.me.name : '';
}

function switchTab(which) {
	var signin = which !== 'signup';
	el('tab-signin').classList.toggle('is-on', signin);
	el('tab-signup').classList.toggle('is-on', !signin);
	el('tab-signin').setAttribute('aria-selected', signin ? 'true' : 'false');
	el('tab-signup').setAttribute('aria-selected', signin ? 'false' : 'true');
	el('form-signin').hidden = !signin;
	el('form-signup').hidden = signin;
	setAlert(el('gate-error'), '');
}

function loadWorld() {
	return api('/api/world').then(function (data) {
		STATE.world = data;
		STATE.me = data.me;
		STATE.countries = data.countries || [];
		STATE.byId = {};
		for (var i = 0; i < STATE.countries.length; i++) STATE.byId[STATE.countries[i].id] = STATE.countries[i];
		renderMe();
		renderStats();
		if (typeof refreshGlobeColours === 'function') refreshGlobeColours();
		return data;
	});
}

function renderStats() {
	var node = el('world-stats');
	if (!node) return;
	var total = STATE.countries.length;
	var claimed = 0;
	for (var i = 0; i < total; i++) if (STATE.countries[i].ownerId) claimed++;
	var provinces = 0;
	for (var id in GLOBE.provinces || {}) {
		if (!STATE.byId[id]) continue;
		provinces += GLOBE.provinces[id].length;
	}
	node.innerHTML =
		'<span>کشورها <b>' + total + '</b></span>' +
		'<span>استان‌ها <b>' + (provinces || '—') + '</b></span>' +
		'<span>گرفته‌شده <b>' + claimed + '</b></span>';
}

function afterSignIn() {
	showWorld();
	return loadWorld().catch(function (error) { toast(message(error)); });
}

function bindGate() {
	el('tab-signin').addEventListener('click', function () { switchTab('signin'); });
	el('tab-signup').addEventListener('click', function () { switchTab('signup'); });

	el('form-signin').addEventListener('submit', function (event) {
		event.preventDefault();
		setAlert(el('gate-error'), '');
		var button = el('signin-submit');
		button.disabled = true;
		api('/api/auth/password', {
			method: 'POST',
			body: { email: el('signin-email').value, password: el('signin-password').value }
		}).then(afterSignIn).catch(function (error) {
			setAlert(el('gate-error'), message(error));
		}).then(function () { button.disabled = false; });
	});

	el('form-signup').addEventListener('submit', function (event) {
		event.preventDefault();
		setAlert(el('gate-error'), '');
		var button = el('signup-submit');
		button.disabled = true;
		api('/api/auth/signup', {
			method: 'POST',
			body: {
				name: el('signup-name').value,
				email: el('signup-email').value,
				password: el('signup-password').value
			}
		}).then(afterSignIn).catch(function (error) {
			setAlert(el('gate-error'), message(error));
		}).then(function () { button.disabled = false; });
	});

	el('logout').addEventListener('click', function () {
		api('/api/auth/logout', { method: 'POST' }).catch(function () {}).then(function () {
			STATE.me = null;
			STATE.signedIn = false;
			showGate();
		});
	});
}

function boot() {
	bindGate();
	api('/api/auth/session').then(function (data) {
		STATE.me = data.player || null;
		return loadWorld().then(showWorld);
	}).catch(function () {
		showGate();
	});
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', boot);
} else {
	boot();
}
`;
