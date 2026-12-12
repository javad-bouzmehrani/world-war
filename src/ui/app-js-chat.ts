export const APP_JS_CHAT = String.raw`

	/* ---- chat inside a running game: the same messenger, labelled with countries ---- */
	var gameChatAt = 0;
	var gameChatUnread = 0;

	function gameChatList() {
		return document.getElementById('game-chat');
	}

	function gameChatOpen() {
		var sheet = document.getElementById('game-chat-sheet');
		return !!(sheet && !sheet.hidden);
	}

	function gameChatSetUnread(count) {
		gameChatUnread = Math.max(0, count | 0);
		var badge = document.getElementById('game-chat-badge');
		if (!badge) return;
		badge.textContent = gameChatUnread > 9 ? '9+' : String(gameChatUnread);
		badge.hidden = gameChatUnread === 0;
	}

	function gameChatScroll() {
		var list = gameChatList();
		if (list) list.scrollTop = list.scrollHeight;
	}

	function gameChatPaint(messages) {
		var list = gameChatList();
		if (list) list.innerHTML = chatHtml({ messages: messages }, true);
	}

	function gameChatUnavailable() {
		var list = gameChatList();
		if (list) list.innerHTML = '<li class="room-empty">برای چت باید عضو یک روم باشی.</li>';
	}

	function openGameChat() {
		var sheet = document.getElementById('game-chat-sheet');
		if (!sheet) return;
		sheet.hidden = false;
		document.body.classList.add('chat-open');
		gameChatSetUnread(0);
		gameChatScroll();
		if (state.roomCode) refreshGameChat(true);
		else gameChatUnavailable();
		var input = document.getElementById('game-chat-input');
		if (input && window.matchMedia('(min-width: 861px)').matches) input.focus();
	}

	function closeGameChat() {
		var sheet = document.getElementById('game-chat-sheet');
		if (!sheet) return;
		sheet.hidden = true;
		document.body.classList.remove('chat-open');
		var button = document.getElementById('game-chat-btn');
		if (button) button.focus();
	}

	/** Delta poll: asks only for what is newer than the last row on screen. */
	function refreshGameChat(force) {
		if (!state.roomCode) return;
		var url = '/rooms/' + state.roomCode + '/messages' + (force || gameChatAt <= 0 ? '' : '?after=' + gameChatAt);
		api(url).then(
			function (data) {
				var previous = state.gameChat || [];
				var merged = mergeMessages(previous, data.messages || []);
				state.gameChat = merged;
				gameChatAt = newestStamp(merged);
				gameChatPaint(merged);
				if (gameChatOpen()) gameChatScroll();
				else if (merged.length > previous.length) gameChatSetUnread(gameChatUnread + (merged.length - previous.length));
			},
			function (err) {
				if (err && err.code === 'not_found') gameChatUnavailable();
			}
		);
	}

	function bindGameChatForm() {
		var form = document.getElementById('game-chat-form');
		if (!form || form.dataset.chatBound) return;
		form.dataset.chatBound = '1';
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			var input = document.getElementById('game-chat-input');
			var text = input ? input.value.trim() : '';
			if (!text || !state.roomCode) return;
			input.value = '';
			api('/rooms/' + state.roomCode + '/messages', { method: 'POST', body: { body: text } }).then(
				function () {
					refreshGameChat(true);
				},
				function (err) {
					if (input) input.value = text;
					toast(errText(err), 'error');
				}
			);
		});
	}

	function stopGameChatPolling() {
		if (state.gameChatTimer) {
			clearInterval(state.gameChatTimer);
			state.gameChatTimer = 0;
		}
	}

	function startGameChat() {
		var button = document.getElementById('game-chat-btn');
		if (button) button.hidden = !state.roomCode;
		bindGameChatForm();
		stopGameChatPolling();
		if (!state.roomCode) return;
		refreshGameChat(true);
		pollWhileVisible('gameChatTimer', function () {
			refreshGameChat(false);
		});
	}

	function stopGameChat() {
		stopGameChatPolling();
		closeGameChat();
		state.gameChat = [];
		gameChatAt = 0;
		gameChatUnread = 0;
		var badge = document.getElementById('game-chat-badge');
		if (badge) badge.hidden = true;
		var button = document.getElementById('game-chat-btn');
		if (button) button.hidden = true;
	}

	document.addEventListener('click', function (event) {
		var target = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
		if (!target) return;
		var action = target.getAttribute('data-action');
		if (action === 'game-chat-open') openGameChat();
		else if (action === 'game-chat-close') closeGameChat();
	});

	document.addEventListener('keydown', function (event) {
		if (event.key === 'Escape' && gameChatOpen()) closeGameChat();
	});
`;
