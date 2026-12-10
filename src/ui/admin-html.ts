/**
 * Document served at `/admin`: a code gate and a three-view control panel for
 * the game owner. It shares the tokens and primitives of the game page.
 */
import { FONT_PRELOAD } from './fonts';

export function adminShell(style: string, script: string, nonce = ''): string {
	return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B0F14">
<meta name="robots" content="noindex, nofollow">
<title>پنل ادمین · جنگ جهانی</title>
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
		<span class="brand__name">اتاق فرمان</span>
	</div>
	<span class="chip chip--accent">ادمین</span>
	<span class="topbar__spacer"></span>
	<a class="btn btn--sm btn--ghost" href="/">دیدن سایت</a>
	<button class="btn btn--sm btn--danger" type="button" id="logout-btn" hidden>خروج</button>
</header>

<main id="main" class="main main--admin" tabindex="-1">
	<div class="login-wrap" id="login-wrap">
		<form class="card login-card" id="login-form" novalidate>
			<span class="eyebrow">دسترسی محدود</span>
			<h1>پنل ادمین</h1>
			<p class="small muted">کد مدیریت را وارد کن. ساخت کد دعوت، افزودن کشور و دیدن آمار بازی از همین‌جا انجام می‌شود.</p>
			<div class="field">
				<label for="admin-code">کد مدیریت</label>
				<div class="secret">
					<input class="input" id="admin-code" type="password" dir="ltr" autocomplete="current-password" spellcheck="false" placeholder="کد مدیریت" aria-describedby="login-error" required>
					<button class="icon-btn" type="button" id="show-code" aria-label="نمایش کد" aria-pressed="false">
						<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12S18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>
					</button>
				</div>
				<p class="field-error" id="login-error" role="alert"></p>
			</div>
			<button class="btn btn--primary btn--block" type="submit" id="login-btn">ورود به پنل</button>
			<p class="tiny faint">کد مدیریت را صاحب بازی می‌داند و در جای امن نگه می‌دارد. این صفحه در موتورهای جستجو ایندکس نمی‌شود.</p>
		</form>
	</div>

	<div id="admin-shell" hidden>
		<div class="admin-head">
			<div>
				<span class="eyebrow">پنل مدیریت</span>
				<h1>اتاق فرماندهی</h1>
				<p>کد دعوت بساز، کشور اضافه کن و ببین بازی در چه وضعی است.</p>
			</div>
			<div class="segmented" role="group" aria-label="بخش‌های پنل">
				<button class="seg" type="button" data-action="view" data-view="overview" aria-pressed="true">نمای کلی</button>
				<button class="seg" type="button" data-action="view" data-view="codes" aria-pressed="false">کدهای دعوت</button>
				<button class="seg" type="button" data-action="view" data-view="country" aria-pressed="false">کشور جدید</button>
			</div>
		</div>

		<section class="admin-view" id="view-overview" aria-label="نمای کلی"></section>
		<section class="admin-view" id="view-codes" aria-label="کدهای دعوت" hidden></section>
		<section class="admin-view" id="view-country" aria-label="کشور جدید" hidden></section>
	</div>
</main>

<div class="toasts" id="toasts" role="status" aria-live="polite"></div>

<script nonce="${nonce}">
${script}
</script>
</body>
</html>`;
}
