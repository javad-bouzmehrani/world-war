/**
 * The rooms client: the page after sign-in (public rooms, a room by code, the
 * create form), the lobby of a room (seats, chat, the owner's country picks and
 * the start button) and the way back into a game that is already running.
 */

export const APP_JS_ROOMS = String.raw`
	function baseId(countryId) {
		var text = String(countryId || '');
		var at = text.indexOf('.');
		return at === -1 ? text : text.slice(at + 1);
	}

	function lobbyAlert(message) {
		var node = document.getElementById('lobby-alert');
		if (!node) return;
		node.hidden = !message;
		node.textContent = message || '';
	}

	var LOBBY_POLL_MS = 22500;
	var lastMessageAt = 0;

	/** Refreshes only while the tab is on screen: a background phone tab costs nothing. */
	function pollWhileVisible(timerKey, tick) {
		function run() {
			if (document.visibilityState === 'hidden') return;
			tick();
		}
		state[timerKey] = setInterval(run, LOBBY_POLL_MS);
		if (!state.visibilityBound) {
			state.visibilityBound = true;
			document.addEventListener('visibilitychange', function () {
				if (document.visibilityState === 'hidden') return;
				if (state.lobbyTimer) refreshRoomsList();
				if (state.roomTimer) refreshRoom(false);
			});
		}
	}

	function stopLobbyPolling() {
		if (state.lobbyTimer) {
			clearInterval(state.lobbyTimer);
			state.lobbyTimer = 0;
		}
	}

	function stopRoomPolling() {
		if (state.roomTimer) {
			clearInterval(state.roomTimer);
			state.roomTimer = 0;
		}
	}

	function stopRoomEverything() {
		stopLobbyPolling();
		stopRoomPolling();
	}

	/** Signed in without a game: the rooms page. */
	function showLobby() {
		showRoomsOnly();
		setFootJoin(false);
	}

	function showRoomsOnly() {
		gate.hidden = true;
		shell.hidden = true;
		tabbar.hidden = true;
		wallet.hidden = true;
		refreshBtn.hidden = true;
		var btn = document.getElementById('rooms-btn');
		if (btn) btn.hidden = true;
		document.getElementById('lobby').hidden = false;
	}

	function showGameScreen() {
		document.getElementById('lobby').hidden = true;
		stopRoomEverything();
	}

	function openLobby(fallback) {
		api('/rooms').then(
			function (data) {
				state.lobby = data;
				showLobby();
				if (data.screen === 'game' && data.room) {
					// The rooms page, with "continue" waiting for the player to tap it.
					renderRoomsPage(data);
					return;
				}
				if (data.screen === 'lobby' && data.room) {
					openRoom(data.room.code);
					return;
				}
				renderRoomsPage(data);
			},
			function (err) {
				toast(errText(err), 'error');
				// Signing in already made a player: the lobby failing must not keep
				// that player on the gate. The game opens and the next tap reloads.
				if (fallback) fallback();
			}
		);
	}

	/** Back into the commander the account already plays in this room. */
	function resumeGame() {
		showGameScreen();
		showShell();
		state.tab = 'command';
		selectTab('command');
		loadTab('command', true);
	}

	function roomTypeLine(room) {
		var bits = [];
		bits.push(room.countryMode === 'choose' ? 'کشور انتخابی' : 'کشور تصادفی');
		bits.push(room.visibility === 'private' ? 'خصوصی' : 'عمومی');
		bits.push(room.status === 'running' ? 'در حال اجرا' : 'در انتظار شروع');
		return bits.join(' · ');
	}

	function roomCardHtml(room) {
		var seats = (room.members || 0) + ' از ' + room.capacity;
		return (
			'<li class="room-item">' +
			'<div class="room-item__main">' +
			'<div class="room-item__name">' +
			esc(room.name) +
			'</div>' +
			'<div class="room-item__meta">' +
			esc(roomTypeLine(room)) +
			' · <span class="room-item__seats num">' +
			esc(seats) +
			' نفر</span>' +
			(room.ownerName ? ' · صاحب روم: ' + esc(room.ownerName) : '') +
			'</div>' +
			'</div>' +
			'<div class="room-item__side"><span class="room-code num">' +
			esc(room.code) +
			'</span>' +
			(isMine(room)
				? '<button class="btn btn--small" type="button" data-action="room-enter">' + (room.status === 'running' ? 'ادامه' : 'برو به روم') + '</button>'
				: room.status === 'running'
					? '<span class="room-item__closed">شروع شده</span>'
					: '<button class="btn btn--small btn--ghost" type="button" data-action="room-join" data-code="' + esc(room.code) + '">ورود</button>') +
			'</div>' +
			'</li>'
		);
	}

	function isMine(room) {
		return !!(room && room.me);
	}

	function resumeCardHtml(room) {
		return (
			'<section class="card resume" role="status">' +
			'<div class="resume__text">' +
			'<div class="resume__title">یک بازی در حال اجرا داری</div>' +
			'<div class="resume__meta">روم ' +
			esc(room.name) +
			' · <span class="num">' +
			esc(room.code) +
			'</span>' +
			(room.me && room.me.countryName ? ' · کشور تو: ' + esc(room.me.countryName) : '') +
			'</div>' +
			'</div>' +
			'<button class="btn" type="button" data-action="room-continue">ادامه بازی</button>' +
			'</section>'
		);
	}

	function roomsPageHtml(data) {
		var resume = data.room && data.room.status === 'running' ? resumeCardHtml(data.room) : '';
		return (
			resume +
			'<section class="card rooms-create" aria-labelledby="create-title">' +
			'<h2 class="card__title" id="create-title">ساخت روم</h2>' +
			'<p class="card__hint">روم خودت را بساز، کد پنج‌رقمی می‌گیری و دیگران با همان کد یا از فهرست عمومی می‌آیند.</p>' +
			'<form id="room-create" class="rooms-form" novalidate>' +
			'<div class="field"><label class="field__label" for="room-name">نام روم</label>' +
			'<input class="input" id="room-name" name="name" maxlength="32" placeholder="مثلاً جنگ شنبه‌ها" />' +
			'<span class="field__error" id="room-name-error"></span></div>' +
			'<div class="field"><span class="field__label">نوع روم</span>' +
			'<div class="chips">' +
			'<label class="chip"><input type="radio" name="visibility" value="public" checked /> <span>عمومی</span></label>' +
			'<label class="chip"><input type="radio" name="visibility" value="private" /> <span>خصوصی</span></label>' +
			'</div></div>' +
			'<div class="field" id="room-pass-field" hidden><label class="field__label" for="room-pass">رمز روم</label>' +
			'<input class="input" id="room-pass" name="password" maxlength="32" autocomplete="new-password" placeholder="دست‌کم ۴ کاراکتر" />' +
			'<span class="field__error" id="room-pass-error"></span></div>' +
			'<div class="field"><span class="field__label">کشورها</span>' +
			'<div class="chips">' +
			'<label class="chip"><input type="radio" name="countryMode" value="random" checked /> <span>تصادفی</span></label>' +
			'<label class="chip"><input type="radio" name="countryMode" value="choose" /> <span>انتخابی</span></label>' +
			'</div>' +
			'<p class="card__hint" id="country-mode-hint">در روم تصادفی، وسیع‌ترین و قوی‌ترین کشورها بین همه قرعه‌کشی می‌شود.</p></div>' +
			'<div class="field"><label class="field__label" for="room-capacity">ظرفیت (۵ تا ۴۰)</label>' +
			'<input class="input num" id="room-capacity" name="capacity" type="number" min="5" max="40" value="40" inputmode="numeric" />' +
			'</div>' +
			'<div class="alert" id="room-create-error" role="alert" hidden></div>' +
			'<button class="btn" id="room-create-btn" type="submit">ساخت روم</button>' +
			'</form></section>' +
			'<section class="card rooms-find" aria-labelledby="find-title">' +
			'<h2 class="card__title" id="find-title">روم‌ها</h2>' +
			'<form id="rooms-search" class="rooms-search" novalidate>' +
			'<label class="sr-only" for="rooms-search-input">کد روم</label>' +
			'<input class="input num" id="rooms-search-input" inputmode="numeric" maxlength="5" placeholder="کد پنج‌رقمی روم" />' +
			'<button class="btn btn--ghost" type="submit">جست‌وجو</button>' +
			'</form>' +
			'<div id="rooms-search-result" class="rooms-result" hidden></div>' +
			'<h3 class="rooms-list__title">روم‌های عمومی</h3>' +
			'<ul class="room-list" id="rooms-list"></ul>' +
			'</section>'
		);
	}

	function renderRoomsPage(data) {
		var body = document.getElementById('lobby-body');
		body.innerHTML = roomsPageHtml(data);
		renderRoomsList(data);
		bindRoomForms();
		stopRoomPolling();
		stopLobbyPolling();
		pollWhileVisible('lobbyTimer', refreshRoomsList);
	}

	function renderRoomsList(data) {
		var list = document.getElementById('rooms-list');
		if (!list) return;
		var rooms = (data && data.rooms) || [];
		if (!rooms.length) {
			list.innerHTML = '<li class="room-empty">هنوز رومی عمومی نیست؛ اول تو یکی بساز.</li>';
			return;
		}
		list.innerHTML = rooms.map(roomCardHtml).join('');
	}

	function refreshRoomsList() {
		api('/rooms').then(
			function (data) {
				state.lobby = data;
				if (data.screen === 'game' && data.room) {
					var slot = document.querySelector('.resume');
					if (slot) slot.outerHTML = resumeCardHtml(data.room);
					else renderRoomsPage(data);
					return;
				}
				renderRoomsList(data);
			},
			function () {}
		);
	}

	function bindRoomForms() {
		var create = document.getElementById('room-create');
		if (create) {
			create.addEventListener('submit', submitCreateRoom);
			create.addEventListener('change', function (event) {
				var name = event.target && event.target.getAttribute('name');
				if (name === 'visibility') {
					var field = document.getElementById('room-pass-field');
					if (field) field.hidden = event.target.value !== 'private';
				}
				if (name === 'countryMode') {
					var hint = document.getElementById('country-mode-hint');
					if (hint) {
						hint.textContent =
							event.target.value === 'choose'
								? 'در روم انتخابی هر نفر روی قوی‌ترین کشور آزاد می‌نشیند و صاحب روم می‌تواند عوضش کند.'
								: 'در روم تصادفی، وسیع‌ترین و قوی‌ترین کشورها بین همه قرعه‌کشی می‌شود.';
					}
				}
			});
		}
		var search = document.getElementById('rooms-search');
		if (search) search.addEventListener('submit', submitRoomSearch);
	}

	function submitCreateRoom(event) {
		event.preventDefault();
		var form = event.currentTarget;
		var name = document.getElementById('room-name');
		var nameError = document.getElementById('room-name-error');
		var visibility = form.querySelector('input[name="visibility"]:checked');
		var mode = form.querySelector('input[name="countryMode"]:checked');
		var password = document.getElementById('room-pass');
		var passError = document.getElementById('room-pass-error');
		var capacity = document.getElementById('room-capacity');
		var alertNode = document.getElementById('room-create-error');
		var btn = document.getElementById('room-create-btn');
		var roomName = name.value.trim();

		setFieldError(name, nameError, roomName.length < 2 ? 'نام روم را بنویس (۲ تا ۳۲ کاراکتر).' : '');
		var isPrivate = visibility && visibility.value === 'private';
		var passValue = password ? password.value : '';
		setFieldError(password || name, passError, isPrivate && passValue.length < 4 ? 'رمز روم باید دست‌کم ۴ کاراکتر باشد.' : '');
		if (!roomName || roomName.length < 2 || (isPrivate && passValue.length < 4)) {
			if (!roomName || roomName.length < 2) name.focus();
			else if (password) password.focus();
			return;
		}

		btn.disabled = true;
		btn.textContent = 'در حال ساخت…';
		api('/rooms', {
			method: 'POST',
			body: {
				name: roomName,
				visibility: isPrivate ? 'private' : 'public',
				countryMode: mode && mode.value === 'choose' ? 'choose' : 'random',
				password: passValue,
				capacity: Number(capacity.value || 40),
			},
		}).then(
			function (data) {
				btn.disabled = false;
				btn.textContent = 'ساخت روم';
				toast('روم ساخته شد؛ کدش ' + data.code, 'ok');
				renderRoomPage(data.room);
			},
			function (err) {
				btn.disabled = false;
				btn.textContent = 'ساخت روم';
				lobbyAlert(errText(err));
				gateMessage(alertNode, errText(err));
			}
		);
	}

	function submitRoomSearch(event) {
		event.preventDefault();
		var input = document.getElementById('rooms-search-input');
		var box = document.getElementById('rooms-search-result');
		var code = (input.value || '').replace(/[^0-9]/g, '');
		box.hidden = false;
		if (!code) {
			box.innerHTML = '<p class="room-empty">کد روم را بنویس.</p>';
			return;
		}
		box.innerHTML = '<p class="room-empty">در حال جست‌وجو…</p>';
		api('/rooms/' + code + '/peek').then(
			function (info) {
				if (!info || info.status !== 'lobby') {
					box.innerHTML = '<p class="room-empty">این روم دیگر در انتظار شروع نیست.</p>';
					return;
				}
				box.innerHTML =
					'<div class="rooms-found">' +
					'<div><div class="room-item__name">' + esc(info.name) + '</div>' +
					'<div class="room-item__meta">' + esc(roomTypeLine(info)) + ' · ' + esc(info.members + ' از ' + info.capacity) + ' نفر</div></div>' +
					(info.needsPassword
						? '<div class="rooms-found__pass"><label class="sr-only" for="rooms-found-pass">رمز روم</label>' +
							'<input class="input" id="rooms-found-pass" type="password" maxlength="32" placeholder="رمز روم" /></div>'
						: '') +
					'<button class="btn btn--small" type="button" data-action="room-join" data-code="' + esc(info.code) + '"' +
					(info.needsPassword ? ' data-needs-pass="1"' : '') + '>ورود به روم</button>' +
					'</div>';
			},
			function (err) {
				box.innerHTML = '<p class="room-empty">' + (err.code === 'not_found' ? 'رومی با این کد نیست.' : esc(errText(err))) + '</p>';
			}
		);
	}

	function joinRoomByCode(code, password) {
		api('/rooms/' + code + '/join', { method: 'POST', body: { password: password || '' } }).then(
			function (detail) {
				lobbyAlert('');
				toast('وارد روم شدی', 'ok');
				renderRoomPage(detail);
			},
			function (err) {
				if (err.code === 'forbidden') {
					var pass = document.getElementById('rooms-found-pass');
					if (pass) {
						pass.focus();
						pass.setAttribute('aria-invalid', 'true');
					}
					lobbyAlert('رمز این روم درست نیست.');
					return;
				}
				lobbyAlert(errText(err));
			}
		);
	}

	function seatsHtml(detail) {
		var canPick = detail.room.me && detail.room.me.role === 'owner' && detail.room.countryMode === 'choose' && detail.room.status === 'lobby';
		var taken = {};
		(detail.countries || []).forEach(function (country) {
			if (country.takenBy) taken[country.id] = country.takenBy;
		});
		var rows = (detail.seat || []).map(function (seat) {
			var badge = seat.role === 'owner' ? '<span class="seat__tag">صاحب روم</span>' : '';
			var country = seat.countryName
				? '<span class="seat__country">' + (seat.flag ? esc(seat.flag) + ' ' : '') + esc(seat.countryName) + '</span>'
				: '<span class="seat__country seat__country--empty">کشور ندارد</span>';
			var picker = '';
			if (canPick) {
				var options = (detail.countries || [])
					.filter(function (row) {
						return !row.takenBy || row.id === seat.countryId;
					})
					.map(function (row) {
						return (
							'<option value="' + esc(row.id) + '"' + (row.id === seat.countryId ? ' selected' : '') + '>' +
							(row.flag ? esc(row.flag) + ' ' : '') + esc(row.nameFa) +
							'</option>'
						);
					})
					.join('');
				picker =
					'<label class="sr-only" for="pick-' + esc(seat.accountId) + '">کشور این فرمانده</label>' +
					'<select class="select seat__pick" id="pick-' + esc(seat.accountId) + '" data-action="room-pick" data-account="' + esc(seat.accountId) + '">' +
					'<option value="">— انتخاب کشور —</option>' + options + '</select>';
			}
			return (
				'<li class="room-seat">' +
				'<span class="seat__avatar" aria-hidden="true">' + esc(seat.name.slice(0, 2)) + '</span>' +
				'<div class="seat__main"><div class="seat__name">' + esc(seat.name) + badge + '</div>' +
				'<div class="seat__meta">' + country + '</div></div>' +
				(picker ? '<div class="seat__action">' + picker + '</div>' : '') +
				'</li>'
			);
		});
		var empty =
			'<li class="room-empty">هنوز کسی جز تو نیست؛ کد روم را برای بقیه بفرست.</li>';
		return rows.length ? rows.join('') : empty;
	}

	function chatHtml(detail) {
		var messages = detail.messages || [];
		if (!messages.length) return '<li class="room-empty">چت خالی است؛ اولین حرف را بزن.</li>';
		return messages
			.map(function (message) {
				return (
					'<li class="chat__row' + (message.mine ? ' chat__row--mine' : '') + '">' +
					'<span class="chat__who">' + esc(message.name) + '</span>' +
					'<span class="chat__body">' + esc(message.body) + '</span>' +
					'</li>'
				);
			})
			.join('');
	}

	function roomFootHtml(detail) {
		var me = detail.room.me;
		var owner = me && me.role === 'owner';
		var startButton = owner
			? '<button class="btn" id="room-start" type="button" data-action="room-start"' + (detail.canStart ? '' : ' disabled') + '>شروع بازی</button>'
			: '<span class="room__wait">برای شروع، صاحب روم باید بزند.</span>';
		return (
			startButton +
			'<span class="room__problem">' + esc(detail.startProblem || '') + '</span>' +
			'<span class="topbar__spacer"></span>' +
			'<button class="btn btn--ghost btn--small" type="button" data-action="room-leave">' + (owner ? 'بستن روم' : 'خروج از روم') + '</button>'
		);
	}

	function roomPageHtml(detail) {
		var room = detail.room;
		var isOwner = room.me && room.me.role === 'owner';
		var modeLine =
			room.countryMode === 'choose'
				? 'کشورها انتخابی است؛ ' + (isOwner ? 'تو برای هر نفر انتخاب می‌کنی.' : 'صاحب روم برای هر نفر انتخاب می‌کند.')
				: 'کشورها تصادفی است؛ هنگام شروع، وسیع‌ترین و قوی‌ترین کشورها قرعه‌کشی می‌شود.';
		return (
			'<div class="room">' +
			'<header class="room__head">' +
			'<button class="btn btn--ghost btn--small" type="button" data-action="rooms-back">→ روم‌ها</button>' +
			'<div class="room__id"><h2 class="room__name">' + esc(room.name) + '</h2>' +
			'<p class="room__meta">کد روم <b class="num">' + esc(room.code) + '</b> · ' + esc(roomTypeLine(room)) +
			' · <span id="room-count">' + esc((room.members || 0) + ' از ' + room.capacity) + '</span> نفر</p></div>' +
			'</header>' +
			'<p class="room__rule">' + esc(modeLine) + ' حداقل ۵ نفر برای شروع لازم است.</p>' +
			'<div class="room__grid">' +
			'<section class="card room__seats" aria-labelledby="seats-title">' +
			'<h3 class="card__title" id="seats-title">فرمانده‌ها</h3>' +
			'<ul class="seat-list" id="room-seats">' + seatsHtml(detail) + '</ul></section>' +
			'<section class="card chat" aria-labelledby="chat-title">' +
			'<h3 class="card__title" id="chat-title">چت روم</h3>' +
			'<ul class="chat" id="room-chat">' + chatHtml(detail) + '</ul>' +
			'<form class="chat__form" id="room-chat-form" novalidate>' +
			'<label class="sr-only" for="room-chat-input">پیام</label>' +
			'<input class="input" id="room-chat-input" maxlength="400" autocomplete="off" placeholder="پیام بنویس…" />' +
			'<button class="btn btn--small" type="submit">بفرست</button>' +
			'</form></section>' +
			'</div>' +
			'<footer class="room__foot" id="room-foot">' + roomFootHtml(detail) + '</footer>' +
			'</div>'
		);
	}

	function renderRoomPage(detail) {
		state.roomCode = detail.room.code;
		state.roomDetail = detail;
		lastMessageAt = detail.messages && detail.messages.length ? detail.messages[0].createdAt : 0;
		showLobby();
		document.getElementById('lobby-body').innerHTML = roomPageHtml(detail);
		stopLobbyPolling();
		bindChatForm();
		scrollChat();
		startRoomPolling(detail.room.code);
	}

	function openRoom(code) {
		lastMessageAt = 0;
		api('/rooms/' + code).then(
			function (detail) {
				renderRoomPage(detail);
			},
			function (err) {
				lobbyAlert(errText(err));
				openLobby();
			}
		);
	}

	function bindChatForm() {
		var form = document.getElementById('room-chat-form');
		if (!form) return;
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			var input = document.getElementById('room-chat-input');
			var body = input.value.trim();
			if (!body || !state.roomCode) return;
			input.value = '';
			api('/rooms/' + state.roomCode + '/messages', { method: 'POST', body: { body: body } }).then(
				function () {
					refreshRoom(true);
				},
				function (err) {
					input.value = body;
					toast(errText(err), 'error');
				}
			);
		});
	}

	function scrollChat() {
		var list = document.getElementById('room-chat');
		if (list) list.scrollTop = list.scrollHeight;
	}

	function startRoomPolling(code) {
		stopRoomPolling();
		state.roomCode = code;
		pollWhileVisible('roomTimer', function () {
			refreshRoom(false);
		});
	}

	/** Newest-first chat rows, deduped by id, so a delta poll can be merged into what is on screen. */
	function mergeMessages(previous, incoming) {
		var seen = {};
		var merged = [];
		(previous || []).concat(incoming || []).forEach(function (message) {
			if (seen[message.id]) return;
			seen[message.id] = true;
			merged.push(message);
		});
		merged.sort(function (a, b) {
			return b.createdAt - a.createdAt;
		});
		return merged;
	}

	/** Re-reads the room and swaps only the seats, chat, header count and footer. */
	function refreshRoom(force) {
		var code = state.roomCode;
		if (!code) return;
		var url = '/rooms/' + code + (lastMessageAt ? '?after=' + lastMessageAt : '');
		api(url).then(
			function (detail) {
				if (state.roomCode !== code) return;
				var previous = state.roomDetail;
				if (lastMessageAt) {
					detail.messages = mergeMessages((previous && previous.messages) || [], detail.messages);
				}
				if (detail.messages && detail.messages.length) lastMessageAt = detail.messages[0].createdAt;
				state.roomDetail = detail;
				if (detail.room.status === 'running') {
					// The owner pressed start (or this is the owner): the game is on.
					toast('بازی شروع شد', 'ok');
					stopRoomEverything();
					refreshHeader(detail);
					resumeGame();
					return;
				}
				var seatsKey = JSON.stringify(detail.seat) + JSON.stringify(detail.canStart) + JSON.stringify(detail.countries.map(function (row) { return row.takenBy; }));
				var previousKey = previous
					? JSON.stringify(previous.seat) + JSON.stringify(previous.canStart) + JSON.stringify(previous.countries.map(function (row) { return row.takenBy; }))
					: '';
				if (force || seatsKey !== previousKey) {
					var seats = document.getElementById('room-seats');
					if (seats) seats.innerHTML = seatsHtml(detail);
					var foot = document.getElementById('room-foot');
					if (foot) foot.innerHTML = roomFootHtml(detail);
					refreshHeader(detail);
				}
				var chat = document.getElementById('room-chat');
				if (chat) {
					var messages = detail.messages || [];
					var previousMessages = (previous && previous.messages) || [];
					var newest = messages.length ? messages[0].id : '';
					var previousNewest = previousMessages.length ? previousMessages[0].id : '';
					if (force || newest !== previousNewest) {
						chat.innerHTML = chatHtml(detail);
						scrollChat();
					}
				}
			},
			function (err) {
				if (err.code === 'not_found') {
					stopRoomEverything();
					lobbyAlert('این روم بسته شد.');
					openLobby();
				}
			}
		);
	}

	function refreshHeader(detail) {
		var count = document.getElementById('room-count');
		if (count) count.textContent = (detail.room.members || 0) + ' از ' + detail.room.capacity;
	}

	function pickCountry(select) {
		var code = state.roomCode;
		var accountId = select.getAttribute('data-account');
		var countryId = select.value;
		if (!code || !accountId || !countryId) return;
		select.disabled = true;
		api('/rooms/' + code + '/seats/' + encodeURIComponent(accountId) + '/country', {
			method: 'POST',
			body: { countryId: countryId },
		}).then(
			function (detail) {
				state.roomDetail = detail;
				var seats = document.getElementById('room-seats');
				if (seats) seats.innerHTML = seatsHtml(detail);
				toast('کشور ثبت شد', 'ok');
			},
			function (err) {
				toast(errText(err), 'error');
				select.disabled = false;
				select.value = '';
			}
		);
	}

	function leaveCurrentRoom() {
		var code = state.roomCode;
		if (!code) {
			openLobby();
			return;
		}
		api('/rooms/leave', { method: 'POST' }).then(
			function () {
				toast('از روم بیرون آمدی', 'ok');
				stopRoomEverything();
				state.roomCode = '';
				openLobby();
			},
			function (err) {
				toast(errText(err), 'error');
			}
		);
	}

	function startCurrentRoom() {
		var code = state.roomCode;
		if (!code) return;
		var btn = document.getElementById('room-start');
		if (btn) {
			btn.disabled = true;
			btn.textContent = 'در حال شروع…';
		}
		api('/rooms/' + code + '/start', { method: 'POST' }).then(
			function () {
				toast('بازی شروع شد', 'ok');
				stopRoomEverything();
				resumeGame();
			},
			function (err) {
				toast(errText(err), 'error');
				if (btn) {
					btn.disabled = false;
					btn.textContent = 'شروع بازی';
				}
			}
		);
	}

	document.addEventListener('click', function (event) {
		var target = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
		if (!target) return;
		var action = target.getAttribute('data-action');
		if (action === 'room-enter') {
			openLobby();
		} else if (action === 'room-continue') {
			resumeGame();
		} else if (action === 'room-join') {
			event.preventDefault();
			var code = target.getAttribute('data-code');
			var passNode = document.getElementById('rooms-found-pass');
			joinRoomByCode(code, target.getAttribute('data-needs-pass') && passNode ? passNode.value : '');
		} else if (action === 'room-start') {
			startCurrentRoom();
		} else if (action === 'room-leave') {
			leaveCurrentRoom();
		} else if (action === 'rooms-back') {
			stopRoomEverything();
			state.roomCode = '';
			openLobby();
		}
	});

	document.addEventListener('change', function (event) {
		var target = event.target;
		if (target && target.getAttribute && target.getAttribute('data-action') === 'room-pick') pickCountry(target);
	});

	var lobbyLogout = document.getElementById('lobby-logout');
	if (lobbyLogout) {
		lobbyLogout.addEventListener('click', function () {
			lobbyLogout.disabled = true;
			api('/auth/logout', { method: 'POST' }).then(
				function () {
					window.location.href = '/';
				},
				function () {
					window.location.href = '/';
				}
			);
		});
	}

	var roomsBtn = document.getElementById('rooms-btn');
	if (roomsBtn) {
		roomsBtn.addEventListener('click', function () {
			// Back to the rooms page; a running game waits there behind "continue".
			openLobby();
		});
	}
`;
