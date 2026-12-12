/**
 * The single document served at `/`: a join gate for first visit and a
 * five-slot dock command room once the player has a token. Markup is static here;
 * the data views are filled in by the client script with skeletons first.
 */
import { FONT_PRELOAD } from './fonts';

export function appShell(style: string, script: string, nonce = ''): string {
	return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B0F14">
<meta name="description" content="جنگ جهانی کلاس ما: با حساب گوگل وارد شو، معدن بخر، موشک شلیک کن و کشور هم‌کلاسی‌ات را تصرف کن.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="جنگ جهانی">
<meta property="og:title" content="جنگ جهانی · اتاق فرمان">
<meta property="og:description" content="با حساب گوگل وارد شو، ۷۵۰ میلیون دلار سرمایه بگیر، معدن طلا بخر و کشور هم‌کلاسی‌ات را تصرف کن.">
<meta property="og:locale" content="fa_IR">
<meta name="twitter:card" content="summary">
<title>جنگ جهانی · اتاق فرمان</title>
${FONT_PRELOAD}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23FF6B2C'/%3E%3Cpath d='M8 21 16 8l8 13H8z' fill='%23140D08'/%3E%3C/svg%3E">
<style>
${style}
</style>
</head>
<body>
<a class="skip-link" href="#main">رفتن به محتوا</a>

<header class="topbar">
	<div class="brand">
		<span class="brand__mark" aria-hidden="true">WW</span>
		<span class="brand__name">جنگ جهانی</span>
	</div>
	<span class="topbar__spacer"></span>
	<div class="hud" id="wallet" hidden>
		<div class="hud__money">
			<span class="hud__label"><span class="wallet__dot" aria-hidden="true"></span>خزانه<span class="hud__trust" id="hud-trust" hidden></span></span>
			<span class="hud__value num" data-live-money aria-label="موجودی">—</span>
		</div>
		<span class="hud__rate num" id="hud-rate" hidden></span>
		<span class="hud__clock num" id="hud-clock" title="ساعت سرور" hidden>—</span>
	</div>
	<button class="icon-btn" id="game-chat-btn" type="button" aria-label="چت روم" data-action="game-chat-open" hidden>
		<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-4.6A8 8 0 0 1 13 4a8 8 0 0 1 8 8Z"/></svg>
		<span class="room__chat-badge icon-btn__badge" id="game-chat-badge" hidden></span>
	</button>
	<button class="icon-btn" id="rooms-btn" type="button" aria-label="روم‌ها" hidden>
		<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
	</button>
	<button class="icon-btn" id="refresh-btn" type="button" aria-label="به‌روزرسانی داده‌ها" hidden>
		<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.6 6.2"/><path d="M20 4v7h-7"/></svg>
	</button>
</header>

<main id="main" class="main" tabindex="-1">
	<section id="gate" class="gate" aria-labelledby="gate-title" hidden>
		<div class="gate__intro">
			<span class="eyebrow">اتاق فرمان · فصل اول جنگ جهانی</span>
			<h1 id="gate-title" class="gate__title">کشورت را بساز، همین امشب حمله کن.</h1>
			<p class="gate__body">با حساب گوگل وارد شو، ۷۵۰ میلیون دلار سرمایه بگیر، معدن طلا بخر و با موشک کشور هم‌کلاسی‌ات را تصرف کن.</p>
			<ul class="gate__points">
				<li>هر حساب گوگل یک فرمانده و یک کشور دارد؛ رمز عبورت را خودت انتخاب می‌کنی.</li>
				<li>معدن، درآمد لحظه‌ای می‌دهد؛ حتی وقتی آفلاین هستی، تا سقف ۲۴ ساعت.</li>
				<li>پدافند فقط موشک هم‌رده یا پایین‌تر را رهگیری می‌کند، نه بالاتر.</li>
			</ul>
			<div class="frontline" aria-label="وضعیت جبهه">
				<div class="frontline__cell">
					<div class="frontline__value num" id="front-owned">—</div>
					<div class="frontline__label">کشور تصرف‌شده</div>
				</div>
				<div class="frontline__cell">
					<div class="frontline__value num" id="front-players">—</div>
					<div class="frontline__label">فرمانده در میدان</div>
				</div>
				<div class="frontline__cell">
					<div class="frontline__value num" id="front-free">—</div>
					<div class="frontline__label">کشور بی‌مالک</div>
				</div>
			</div>
			<div class="live-line" id="gate-live" hidden>
				<span class="live-line__dot" aria-hidden="true"></span>
				<span class="live-line__label">جبهه همین حالا</span>
				<span class="live-line__text" id="gate-live-text"></span>
			</div>
			<div class="radar" aria-hidden="true">
				<span class="radar__blip" style="top:38%;left:44%"></span>
				<span class="radar__blip radar__blip--b" style="top:62%;left:30%"></span>
				<span class="radar__blip radar__blip--c" style="top:30%;left:68%"></span>
			</div>
		</div>

		<div class="card gate__card" id="gate-card">
			<div class="gate__card-head">
				<span class="eyebrow">شروع فرماندهی</span>
				<h2>ورود به میدان</h2>
				<p class="small muted">با حساب گوگل وارد شو؛ کشور و ۷۵۰ میلیون دلار سرمایه همان لحظه مال تو می‌شود.</p>
			</div>
			<a class="btn btn--google btn--block" id="google-btn" href="/api/auth/google/start" rel="nofollow">
				<svg class="btn__icon" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
					<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
					<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
					<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
					<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
				</svg>
				ورود با گوگل
			</a>
			<div class="alert" id="gate-alert" role="alert" hidden></div>
			<details class="gate__more" id="password-more">
				<summary>ورود با ایمیل و رمز عبور</summary>
				<form class="join-form" id="password-form" novalidate>
					<div class="field">
						<label for="login-email">ایمیل</label>
						<input class="input" id="login-email" name="email" type="email" dir="ltr" autocomplete="email" spellcheck="false" placeholder="you@gmail.com" required>
					</div>
					<div class="field">
						<label for="login-password">رمز عبور</label>
						<input class="input" id="login-password" name="password" type="password" autocomplete="current-password" required>
					</div>
					<div class="alert" id="login-error" role="alert" hidden></div>
					<button class="btn btn--primary btn--block" type="submit" id="login-btn">ورود</button>
				</form>
			</details>
			<p class="tiny faint">رمز عبور را خودت بعد از انتخاب حساب گوگل تعیین می‌کنی؛ هیچ‌کس رمز گوگلت را نمی‌بیند.</p>
		</div>

		<form class="card gate__card" id="setup-form" novalidate hidden>
			<div class="gate__card-head">
				<span class="eyebrow">یک قدم مانده</span>
				<h2>رمز عبورت را انتخاب کن</h2>
				<p class="small muted">حسابت تأیید شد. نام فرمانده و یک رمز عبور بگذار تا وارد میدان شوی؛ دفعهٔ بعد با همین رمز یا با گوگل وارد می‌شوی.</p>
			</div>
			<div class="join-form">
				<div class="field">
					<label for="setup-name">نام فرمانده</label>
					<input class="input" id="setup-name" name="name" maxlength="24" autocomplete="nickname" placeholder="مثلاً علیرضا" aria-describedby="setup-name-hint setup-name-error" required>
					<p class="hint" id="setup-name-hint">۲ تا ۲۴ کاراکتر؛ حروف، رقم، فاصله، نقطه، خط تیره.</p>
					<p class="field-error" id="setup-name-error" role="alert"></p>
				</div>
				<div class="field">
					<label for="setup-password">رمز عبور</label>
					<input class="input" id="setup-password" name="password" type="password" minlength="8" autocomplete="new-password" aria-describedby="setup-password-hint setup-password-error" required>
					<p class="hint" id="setup-password-hint">حداقل ۸ کاراکتر، با حرف و رقم.</p>
					<p class="field-error" id="setup-password-error" role="alert"></p>
				</div>
				<div class="field">
					<label for="setup-confirm">تکرار رمز عبور</label>
					<input class="input" id="setup-confirm" name="confirm" type="password" minlength="8" autocomplete="new-password" aria-describedby="setup-confirm-error" required>
					<p class="field-error" id="setup-confirm-error" role="alert"></p>
				</div>
			</div>
			<div class="alert" id="setup-error" role="alert" hidden></div>
			<button class="btn btn--primary btn--block" type="submit" id="setup-btn">ساخت حساب و ورود</button>
		</form>
	</section>

	<section id="lobby" class="lobby" aria-labelledby="lobby-title" hidden>
		<div class="lobby__inner">
			<header class="lobby__head">
				<div class="lobby__id">
					<h1 id="lobby-title" class="lobby__title">روم‌های بازی</h1>
					<p class="lobby__sub" id="lobby-hello">یک روم بساز یا به روم دوستانت بپیوند.</p>
				</div>
				<button class="btn btn--ghost btn--small" id="lobby-logout" type="button">خروج از حساب</button>
			</header>
			<div class="alert" id="lobby-alert" role="alert" hidden></div>
			<div id="lobby-body"></div>
		</div>
	</section>

	<div id="shell" hidden>
		<section id="panel-command" class="screen" role="tabpanel" aria-labelledby="tab-command" tabindex="0"></section>
		<section id="panel-map" class="screen" role="tabpanel" aria-labelledby="tab-map" tabindex="0" hidden></section>
		<section id="panel-shop" class="screen" role="tabpanel" aria-labelledby="tab-shop" tabindex="0" hidden></section>
		<section id="panel-state" class="screen" role="tabpanel" aria-labelledby="tab-state" tabindex="0" hidden></section>
		<section id="panel-industry" class="screen" role="tabpanel" aria-labelledby="tab-industry" tabindex="0" hidden></section>
		<section id="panel-war" class="screen" role="tabpanel" aria-labelledby="tab-war" tabindex="0" hidden></section>
		<section id="panel-events" class="screen" role="tabpanel" aria-labelledby="tab-events" tabindex="0" hidden></section>
		<section id="panel-board" class="screen" role="tabpanel" aria-labelledby="tab-board" tabindex="0" hidden></section>
		<section id="panel-store" class="screen" role="tabpanel" aria-labelledby="tab-store" tabindex="0" hidden></section>
		<section id="panel-log" class="screen" role="tabpanel" aria-labelledby="tab-log" tabindex="0" hidden></section>
	</div>
</main>

<footer class="site-foot" id="site-foot">
	<span class="site-foot__note">جنگ جهانی · بازی کلاسی فصل اول</span>
	<span class="site-foot__spacer"></span>
	<a class="site-foot__link" href="#gate-card" id="foot-join">ورود با گوگل</a>
	<a class="site-foot__link" href="/admin" id="foot-admin">پنل ادمین</a>
</footer>

<nav class="dock" id="tabbar" role="tablist" aria-label="بخش‌های بازی" hidden>
	<button class="dock__item" id="tab-command" type="button" role="tab" aria-selected="true" aria-controls="panel-command" data-tab="command">
		<span class="dock__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m15.4 8.6-2 4.8-4.8 2 2-4.8z"/></svg></span>
		<span class="dock__label">فرمان</span>
	</button>
	<button class="dock__item" id="tab-war" type="button" role="tab" aria-selected="false" aria-controls="panel-war" data-tab="war" tabindex="-1">
		<span class="dock__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3 5 13.5h5.5L9 21l8-10.5h-5.5z"/></svg></span>
		<span class="dock__label">حمله زمینی</span>
	</button>
	<button class="dock__item dock__item--strike" id="tab-map" type="button" role="tab" aria-selected="false" aria-controls="panel-map" data-tab="map" tabindex="-1">
		<span class="dock__strike" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle cx="12" cy="12" r="2.2"/></svg></span>
		<span class="dock__label">حمله</span>
	</button>
	<button class="dock__item" id="tab-shop" type="button" role="tab" aria-selected="false" aria-controls="panel-shop" data-tab="shop" tabindex="-1">
		<span class="dock__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 8h15l-1.1 10.4a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8"/></svg></span>
		<span class="dock__label">بازار</span>
	</button>
	<button class="dock__item dock__item--more" id="dock-more" type="button" data-dock="more" aria-expanded="false" aria-controls="more-sheet">
		<span class="dock__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg></span>
		<span class="dock__label">بیشتر</span>
	</button>
</nav>

<div class="sheet-backdrop" id="more-scrim" data-more-close hidden></div>
<div class="sheet more" id="more-sheet" role="dialog" aria-modal="true" aria-labelledby="more-title" hidden>
	<div class="sheet__grip" aria-hidden="true"></div>
	<div class="more__head">
		<div>
			<span class="eyebrow">اتاق فرمان</span>
			<h2 id="more-title">بخش‌های دیگر</h2>
		</div>
		<button class="icon-btn" type="button" data-more-close aria-label="بستن">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
		</button>
	</div>
	<div class="more__grid">
		<button class="more__tile" id="tab-store" type="button" data-go="store" aria-controls="panel-store">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8 12 3.5 20.5 8v12H3.5z"/><path d="M3.5 8h17M8 20v-6.5h8V20"/></svg>
			<b>انبار</b>
			<span>موشک، سیلو و تجهیزات</span>
		</button>
		<button class="more__tile" id="tab-industry" type="button" data-go="industry" aria-controls="panel-industry">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 20.5V11l5 3V9.5l5 3V7l6.5 4v9.5z"/><path d="M3.5 20.5h17"/></svg>
			<b>کارخانه و معدن</b>
			<span>ساخت کارخانه، مواد اولیه و خط تولید</span>
		</button>
		<button class="more__tile" id="tab-log" type="button" data-go="log" aria-controls="panel-log">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5h11l3.5 3.5v13.5H5z"/><path d="M9 9h6M9 12.5h6M9 16h4"/></svg>
			<b>گزارش</b>
			<span>حمله‌ها، مهار پدافند و خسارت‌ها</span>
		</button>
		<button class="more__tile" id="tab-state" type="button" data-go="state" aria-controls="panel-state">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.5 12 4l8.5 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20.5h18"/></svg>
			<b>دولت</b>
			<span>اتحاد و پیمان‌ها</span>
		</button>
		<button class="more__tile" id="tab-events" type="button" data-go="events" aria-controls="panel-events">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 5.5h15v13h-15z"/><path d="M7.5 9.5h9M7.5 13h9M7.5 16.5h5"/></svg>
			<b>رویدادها</b>
			<span>زلزله، سیل، ویروس و بحران‌ها</span>
		</button>
		<button class="more__tile" id="tab-board" type="button" data-go="board" aria-controls="panel-board">
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v3.5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5.5v1.8a3 3 0 0 0 3 3M16 5.5h2.5v1.8a3 3 0 0 1-3 3"/><path d="M12 11.5V16M9 20h6"/></svg>
			<b>رتبه‌ها</b>
			<span>جدول فرماندهان و قدرت‌ها</span>
		</button>
	</div>
	<div class="more__account">
		<div class="more__who">
			<span class="eyebrow">فرمانده</span>
			<b id="more-name">—</b>
			<span class="more__meta num" id="more-meta"></span>
		</div>
		<button class="btn btn--ghost btn--sm" type="button" data-action="logout">خروج</button>
	</div>
</div>

<div id="overlay" hidden></div>

<div class="chat-sheet" id="game-chat-sheet" hidden>
	<div class="chat-sheet__backdrop" data-action="game-chat-close"></div>
	<section class="chat-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="game-chat-title">
		<header class="chat-sheet__head">
			<div>
				<h3 class="chat-sheet__title" id="game-chat-title">چت بازی</h3>
				<p class="chat-sheet__sub">پیام به همه فرمانده‌های این روم؛ نام و کشور هر کس روی پیامش هست.</p>
			</div>
			<button class="chat-sheet__close" type="button" data-action="game-chat-close" aria-label="بستن چت">×</button>
		</header>
		<ul class="chat" id="game-chat" aria-live="polite"><li class="room-empty">در حال گرفتن پیام‌ها…</li></ul>
		<form class="chat__form" id="game-chat-form" novalidate>
			<label class="sr-only" for="game-chat-input">پیام</label>
			<input class="input" id="game-chat-input" maxlength="400" autocomplete="off" placeholder="پیام بنویس…" />
			<button class="btn btn--small" type="submit">بفرست</button>
		</form>
	</section>
</div>
<div class="toasts" id="toasts" role="status" aria-live="polite"></div>

<script nonce="${nonce}">
${script}
</script>
</body>
</html>`;
}
