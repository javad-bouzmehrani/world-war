/**
 * The single document served at `/`: a join gate for a first visit and one
 * full-screen globe once the player is in. Markup is static here; every number
 * on the page comes from `/api/world`, so the file never guesses at game state.
 */

import { FONT_FACE_CSS, FONT_PRELOAD } from './fonts';

export function appShell(css: string, js: string, nonce = ''): string {
	const script = nonce ? `<script nonce="${nonce}">${js}</script>` : `<script>${js}</script>`;
	return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#070d18">
<meta name="color-scheme" content="dark">
<title>جنگ جهانی — کره</title>
${FONT_PRELOAD}
<style>${FONT_FACE_CSS}${css}</style>
</head>
<body>
<div class="app" id="app">

	<section class="gate" id="gate" hidden>
		<div class="gate__card">
			<div class="gate__brand">
				<span class="gate__mark" aria-hidden="true">◍</span>
				<div>
					<h1 class="gate__title">جنگ جهانی</h1>
					<p class="gate__sub">یک کره، بیست‌وپنج کشور، چهل‌وهشت استان</p>
				</div>
			</div>

			<div class="tabs" role="tablist" aria-label="ورود یا ثبت‌نام">
				<button class="tab is-on" id="tab-signin" role="tab" aria-selected="true" type="button">ورود</button>
				<button class="tab" id="tab-signup" role="tab" aria-selected="false" type="button">ثبت‌نام</button>
			</div>

			<form class="form" id="form-signin" novalidate>
				<label class="field">
					<span class="field__label">ایمیل</span>
					<input class="input" type="email" id="signin-email" autocomplete="email" dir="ltr" required>
				</label>
				<label class="field">
					<span class="field__label">رمز</span>
					<input class="input" type="password" id="signin-password" autocomplete="current-password" dir="ltr" required>
				</label>
				<button class="btn btn--primary" type="submit" id="signin-submit">ورود به کره</button>
			</form>

			<form class="form" id="form-signup" novalidate hidden>
				<label class="field">
					<span class="field__label">نام فرمانده</span>
					<input class="input" type="text" id="signup-name" maxlength="24" autocomplete="nickname" required>
				</label>
				<label class="field">
					<span class="field__label">ایمیل</span>
					<input class="input" type="email" id="signup-email" autocomplete="email" dir="ltr" required>
				</label>
				<label class="field">
					<span class="field__label">رمز (حداقل ۸ نویسه)</span>
					<input class="input" type="password" id="signup-password" autocomplete="new-password" dir="ltr" required>
				</label>
				<button class="btn btn--primary" type="submit" id="signup-submit">ساختن حساب</button>
			</form>

			<p class="alert" id="gate-error" role="alert" hidden></p>
			<a class="btn btn--ghost btn--block" id="google-btn" href="/api/auth/google/start" rel="nofollow">ورود با گوگل</a>
		</div>
	</section>

	<main class="world" id="world" hidden>
		<canvas id="globe" class="globe" aria-label="کره‌ی زمین"></canvas>

		<header class="hud hud--top">
			<div class="hud__brand">
				<span class="hud__mark" aria-hidden="true">◍</span>
				<span class="hud__name">جنگ جهانی</span>
			</div>
			<div class="hud__stats" id="world-stats"></div>
			<div class="hud__me">
				<span class="hud__player" id="me-name"></span>
				<button class="icon-btn" id="logout" type="button" title="خروج" aria-label="خروج">
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
				</button>
			</div>
		</header>

		<div class="hud hud--side">
			<button class="icon-btn" id="zoom-in" type="button" aria-label="بزرگ‌تر">+</button>
			<button class="icon-btn" id="zoom-out" type="button" aria-label="کوچک‌تر">−</button>
			<button class="icon-btn" id="reset-view" type="button" aria-label="بازگشت به نمای کامل">
				<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
			</button>
		</div>

		<p class="hint" id="hint">بکش تا بچرخد · دو انگشت برای بزرگ‌نمایی · روی کشور بزن</p>

		<aside class="sheet" id="sheet" hidden aria-live="polite">
			<button class="sheet__close" id="sheet-close" type="button" aria-label="بستن">×</button>
			<div class="sheet__head">
				<span class="sheet__flag" id="sheet-flag"></span>
				<div class="sheet__titles">
					<h2 class="sheet__title" id="sheet-title"></h2>
					<p class="sheet__sub" id="sheet-sub"></p>
				</div>
			</div>
			<div class="sheet__stats" id="sheet-stats"></div>
			<div class="sheet__provinces" id="sheet-provinces"></div>
			<button class="btn btn--primary" id="sheet-claim" type="button" hidden>این کشور را بگیر</button>
			<p class="alert" id="sheet-error" role="alert" hidden></p>
		</aside>
	</main>

	<div class="toast" id="toast" role="status" hidden></div>
</div>
${script}
</body>
</html>`;
}
