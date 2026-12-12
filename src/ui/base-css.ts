/**
 * Design tokens and primitives shared by the game and the admin panel.
 * One accent (signal orange) on a dark command-room neutral scale, one sans
 * face for text and a tabular data face for numbers.
 */
import { FONT_FACE_CSS } from './fonts';

export const BASE_CSS = FONT_FACE_CSS + String.raw`
:root {
	color-scheme: dark;
	--bg: #0B0F14;
	--surface: #111821;
	--surface-2: #16202B;
	--surface-3: #1B2836;
	--border: #233140;
	--border-strong: #33475B;
	--text: #E9EFF6;
	--muted: #93A6BA;
	--faint: #7E91A6;
	--accent: #FF6B2C;
	--accent-soft: rgba(255, 107, 44, 0.14);
	--accent-strong: #FF8A54;
	--accent-ink: #140D08;
	--ok: #3DDC97;
	--ok-soft: rgba(61, 220, 151, 0.14);
	--warn: #FFC24B;
	--warn-soft: rgba(255, 194, 75, 0.14);
	--danger: #FF5C7A;
	--danger-soft: rgba(255, 92, 122, 0.14);
	--info: #5AB8FF;
	--r-sm: 10px;
	--r-lg: 18px;
	--sh-1: 0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 8px 20px rgba(0, 0, 0, 0.32);
	--sh-2: 0 24px 60px rgba(0, 0, 0, 0.5);
	--s1: 4px;
	--s2: 8px;
	--s3: 12px;
	--s4: 16px;
	--s5: 24px;
	--s6: 32px;
	--s7: 48px;
	--font-sans: 'IRANSansX', 'Vazirmatn', 'Segoe UI', system-ui, -apple-system, 'Noto Sans Arabic', Tahoma, sans-serif;
	--font-data: 'SF Mono', ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace;
	--fs-xs: 12px;
	--fs-sm: 14px;
	--fs-md: 16px;
	--fs-lg: 20px;
	--fs-xl: 26px;
	--fs-2xl: clamp(30px, 7vw, 44px);
	--nav-h: 78px;
	--top-h: 60px;
}

*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
	margin: 0;
	min-height: 100dvh;
	background: var(--bg);
	color: var(--text);
	font-family: var(--font-sans);
	font-size: var(--fs-md);
	line-height: 1.6;
	-webkit-font-smoothing: antialiased;
	text-align: start;
}

body::before {
	content: '';
	position: fixed;
	inset: 0;
	z-index: 0;
	pointer-events: none;
	background:
		radial-gradient(120% 80% at 85% -15%, rgba(255, 107, 44, 0.13), transparent 62%),
		radial-gradient(90% 60% at 0% 0%, rgba(90, 184, 255, 0.07), transparent 58%),
		repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.022) 0 1px, transparent 1px 56px),
		repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.022) 0 1px, transparent 1px 56px);
}

h1, h2, h3, h4 { margin: 0; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; }
p { margin: 0; }
a { color: var(--accent-strong); text-decoration: none; }
a:hover { text-decoration: underline; }
img { max-width: 100%; }
button, input, select, textarea { font: inherit; color: inherit; }
[hidden] { display: none !important; }

:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}

.visually-hidden {
	position: absolute;
	width: 1px; height: 1px;
	margin: -1px; padding: 0;
	overflow: hidden;
	clip: rect(0 0 0 0);
	white-space: nowrap;
	border: 0;
}

.skip-link {
	position: absolute;
	inset-inline-start: var(--s4);
	top: -64px;
	z-index: 60;
	padding: 10px var(--s4);
	background: var(--accent);
	color: var(--accent-ink);
	border-radius: var(--r-sm);
	font-weight: 700;
	transition: top 140ms ease-out;
}
.skip-link:focus-visible { top: var(--s2); text-decoration: none; }

.num {
	font-family: var(--font-data);
	font-variant-numeric: tabular-nums;
	letter-spacing: -0.01em;
	unicode-bidi: isolate;
}

.eyebrow {
	display: inline-flex;
	align-items: center;
	gap: var(--s2);
	font-size: var(--fs-xs);
	font-weight: 600;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	color: var(--accent);
}

.eyebrow::before {
	content: '';
	width: 22px;
	height: 2px;
	background: currentColor;
	border-radius: 2px;
}

.muted { color: var(--muted); }
.faint { color: var(--faint); }
.small { font-size: var(--fs-sm); }
.tiny { font-size: var(--fs-xs); line-height: 1.5; }
.strong { font-weight: 700; }

/* ---------- surfaces ---------- */

.card {
	position: relative;
	background: linear-gradient(180deg, rgba(255, 255, 255, 0.028), rgba(255, 255, 255, 0) 40%), var(--surface);
	border: 1px solid var(--border);
	border-radius: var(--r-lg);
	box-shadow: var(--sh-1);
	padding: var(--s4);
}

.card--flush { padding: 0; overflow: hidden; }
.card--accent { border-color: rgba(255, 107, 44, 0.45); }

.section-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: var(--s3);
	margin-bottom: var(--s3);
}

.section-head h2 { font-size: var(--fs-lg); }
.section-head .hint { font-size: var(--fs-xs); color: var(--faint); }

.divider { height: 1px; background: var(--border); border: 0; margin: var(--s4) 0; }

/* ---------- controls ---------- */

.btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: var(--s2);
	min-height: 44px;
	padding: 0 var(--s4);
	border: 1px solid var(--border-strong);
	border-radius: var(--r-sm);
	background: var(--surface-2);
	color: var(--text);
	font-size: var(--fs-sm);
	font-weight: 700;
	cursor: pointer;
	transition: transform 140ms ease-out, background-color 140ms ease-out, border-color 140ms ease-out;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

.btn:hover:not(:disabled) { background: var(--surface-3); border-color: var(--muted); }
.btn:active:not(:disabled) { transform: scale(0.98); }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }

.btn--primary {
	background: linear-gradient(180deg, var(--accent-strong), var(--accent));
	border-color: transparent;
	color: var(--accent-ink);
	box-shadow: 0 10px 26px rgba(255, 107, 44, 0.24);
}
.btn--primary:hover:not(:disabled) { background: var(--accent-strong); border-color: transparent; }

.btn--ghost { background: transparent; border-color: var(--border); }
.btn--ghost:hover:not(:disabled) { background: var(--surface-2); }

.btn--danger { background: var(--danger-soft); border-color: rgba(255, 92, 122, 0.4); color: var(--danger); }
.btn--block { width: 100%; }
.btn--sm { min-height: 36px; padding: 0 var(--s3); font-size: var(--fs-xs); }

.icon-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	border-radius: var(--r-sm);
	border: 1px solid transparent;
	background: transparent;
	color: var(--muted);
	cursor: pointer;
	transition: background-color 140ms ease-out, color 140ms ease-out;
}
.icon-btn { position: relative; }
.icon-btn:hover { background: var(--surface-2); color: var(--text); }
.icon-btn .icon-btn__badge { position: absolute; top: 2px; inset-inline-end: 2px; }

.field { display: grid; gap: 6px; }
.field > label { font-size: var(--fs-xs); font-weight: 700; color: var(--muted); letter-spacing: 0.02em; }

.input {
	width: 100%;
	min-height: 48px;
	padding: 0 var(--s3);
	border: 1px solid var(--border-strong);
	border-radius: var(--r-sm);
	background: var(--bg);
	color: var(--text);
	font-size: var(--fs-md);
	transition: border-color 140ms ease-out, box-shadow 140ms ease-out;
}
.input::placeholder { color: var(--faint); }
.input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.input[aria-invalid='true'] { border-color: var(--danger); }
.input--code { font-family: var(--font-data); letter-spacing: 0.16em; text-align: center; font-size: var(--fs-lg); text-transform: uppercase; }

select.input { appearance: none; padding-inline-end: var(--s6); }

.hint { font-size: var(--fs-xs); color: var(--faint); }
.field-error { font-size: var(--fs-xs); color: var(--danger); min-height: 16px; }

.chip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	background: var(--surface-2);
	border: 1px solid var(--border);
	font-size: var(--fs-xs);
	font-weight: 600;
	color: var(--muted);
	white-space: nowrap;
}
.chip--accent { background: var(--accent-soft); border-color: rgba(255, 107, 44, 0.4); color: var(--accent-strong); }
.chip--ok { background: var(--ok-soft); border-color: rgba(61, 220, 151, 0.35); color: var(--ok); }
.chip--warn { background: var(--warn-soft); border-color: rgba(255, 194, 75, 0.35); color: var(--warn); }
.chip--danger { background: var(--danger-soft); border-color: rgba(255, 92, 122, 0.35); color: var(--danger); }
.chip--active { background: var(--accent-soft); border-color: rgba(255, 107, 44, 0.5); color: var(--accent-strong); }
.chiprow { display: flex; flex-wrap: wrap; gap: 6px; margin-top: var(--s3); }
.chiprow .chip { cursor: pointer; font-family: inherit; }
.stat__note { display: block; font-size: 11px; color: var(--faint); margin-top: 2px; }
.stats--stack { grid-template-columns: minmax(0, 1fr); }

.bar {
	position: relative;
	height: 6px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.07);
	overflow: hidden;
}
.bar > span {
	display: block;
	height: 100%;
	border-radius: inherit;
	background: linear-gradient(90deg, var(--ok), #7BE9BD);
	transition: width 320ms ease-out;
}
.bar--warn > span { background: linear-gradient(90deg, var(--warn), #FFDA8E); }
.bar--danger > span { background: linear-gradient(90deg, var(--danger), #FF9BAE); }

.skeleton {
	position: relative;
	overflow: hidden;
	background: var(--surface-2);
	border-radius: var(--r-sm);
}
.skeleton::after {
	content: '';
	position: absolute;
	inset: 0;
	background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.06), transparent);
	transform: translateX(-100%);
	animation: shimmer 1.4s infinite;
}
@keyframes shimmer { to { transform: translateX(100%); } }

.empty {
	display: grid;
	gap: var(--s3);
	justify-items: start;
	padding: var(--s5) var(--s4);
	border: 1px dashed var(--border-strong);
	border-radius: var(--r-lg);
	background: rgba(255, 255, 255, 0.015);
}
.empty h3 { font-size: var(--fs-md); }
.empty p { font-size: var(--fs-sm); color: var(--muted); max-width: 46ch; }

.alert {
	display: flex;
	gap: var(--s3);
	align-items: flex-start;
	padding: var(--s3) var(--s4);
	border-radius: var(--r-sm);
	border: 1px solid rgba(255, 92, 122, 0.35);
	background: var(--danger-soft);
	font-size: var(--fs-sm);
}
.alert--warn { border-color: rgba(255, 194, 75, 0.35); background: var(--warn-soft); }
.alert--ok { border-color: rgba(61, 220, 151, 0.35); background: var(--ok-soft); }

/* ---------- toasts ---------- */

.toasts {
	position: fixed;
	inset-inline: 0;
	bottom: calc(var(--nav-h) + 12px + env(safe-area-inset-bottom));
	z-index: 80;
	display: grid;
	gap: var(--s2);
	justify-items: center;
	padding-inline: var(--s4);
	pointer-events: none;
}

.toast {
	max-width: min(460px, 100%);
	padding: 10px var(--s4);
	border-radius: var(--r-sm);
	border: 1px solid var(--border-strong);
	background: var(--surface-3);
	box-shadow: var(--sh-2);
	font-size: var(--fs-sm);
	font-weight: 600;
	animation: toast-in 200ms ease-out;
}
.toast--ok { border-color: rgba(61, 220, 151, 0.45); }
.toast--error { border-color: rgba(255, 92, 122, 0.45); }

@keyframes toast-in {
	from { opacity: 0; transform: translateY(8px); }
	to { opacity: 1; transform: translateY(0); }
}

/* ---------- sheet ---------- */

.sheet-backdrop {
	position: fixed;
	inset: 0;
	z-index: 70;
	background: rgba(4, 7, 10, 0.68);
	backdrop-filter: blur(3px);
	animation: fade-in 160ms ease-out;
}

.sheet {
	position: fixed;
	inset-inline: 0;
	bottom: 0;
	z-index: 71;
	max-height: 88dvh;
	overflow-y: auto;
	overscroll-behavior: contain;
	padding: var(--s4) var(--s4) calc(var(--s5) + env(safe-area-inset-bottom));
	background: var(--surface);
	border-top: 1px solid var(--border-strong);
	border-radius: 22px 22px 0 0;
	box-shadow: var(--sh-2);
	animation: sheet-up 240ms ease-out;
}

.sheet__grip {
	width: 44px;
	height: 4px;
	border-radius: 999px;
	background: var(--border-strong);
	margin: 0 auto var(--s4);
}

.sheet__head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: var(--s3);
	margin-bottom: var(--s4);
}

@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes sheet-up {
	from { transform: translateY(24px); opacity: 0; }
	to { transform: translateY(0); opacity: 1; }
}

@media (min-width: 720px) {
	.sheet {
		inset-inline: auto;
		inset-inline-end: 50%;
		transform: translateX(50%);
		width: min(520px, 92vw);
		bottom: 24px;
		border-radius: var(--r-lg);
		border: 1px solid var(--border-strong);
	}
}

/* ---------- layout ---------- */

.topbar {
	position: sticky;
	top: 0;
	z-index: 40;
	display: flex;
	align-items: center;
	gap: var(--s3);
	min-height: var(--top-h);
	padding: var(--s2) var(--s4);
	padding-top: calc(var(--s2) + env(safe-area-inset-top));
	background: rgba(11, 15, 20, 0.86);
	backdrop-filter: blur(14px);
	border-bottom: 1px solid var(--border);
}

.brand { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.brand__mark {
	width: 30px;
	height: 30px;
	flex: none;
	border-radius: 9px;
	background: linear-gradient(140deg, var(--accent-strong), #C4441A);
	display: grid;
	place-items: center;
	color: var(--accent-ink);
	font-weight: 800;
	font-size: 13px;
	box-shadow: 0 6px 16px rgba(255, 107, 44, 0.3);
}
.brand__name { font-size: var(--fs-sm); font-weight: 800; letter-spacing: -0.01em; white-space: nowrap; }

.topbar__spacer { flex: 1; }

.hud { display: inline-flex; align-items: center; gap: var(--s2); }
.hud__money { display: grid; justify-items: end; gap: 1px; line-height: 1.1; }
.hud__label { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; font-weight: 600; color: var(--faint); letter-spacing: 0.2px; }
.hud__value { font-size: var(--fs-lg); font-weight: 700; font-variant-numeric: tabular-nums; color: var(--text); }
.hud__rate { font-size: 10px; font-weight: 600; color: var(--ok); font-variant-numeric: tabular-nums; }
.hud__trust { font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; }
.hud__trust.is-trusted { color: var(--ok); }
.hud__trust.is-warm { color: var(--warn); }
.hud__trust.is-cool { color: var(--muted); }
.hud__trust.is-hostile { color: var(--danger); }
.hud__trust::before { content: "· "; }
.wallet__dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 0 3px var(--ok-soft); }

.main { position: relative; z-index: 1; width: 100%; max-width: 1180px; margin-inline: auto; padding: var(--s4) var(--s4) calc(var(--nav-h) + var(--s6) + env(safe-area-inset-bottom)); }

/* ---------- dock ---------- */

.dock {
	position: fixed;
	inset-inline: 0;
	bottom: 0;
	z-index: 50;
	display: grid;
	grid-template-columns: repeat(5, minmax(0, 1fr));
	align-items: end;
	gap: 2px;
	padding: 4px var(--s2) calc(6px + env(safe-area-inset-bottom));
	background: linear-gradient(180deg, rgba(13, 18, 24, 0.72), rgba(11, 15, 20, 0.97) 40%);
	backdrop-filter: blur(18px);
	border-top: 1px solid var(--border);
	min-height: var(--nav-h);
}

.dock__item {
	position: relative;
	display: grid;
	justify-items: center;
	align-content: center;
	gap: 3px;
	min-height: 56px;
	padding: 2px;
	border: 0;
	border-radius: var(--r-sm);
	background: transparent;
	color: var(--faint);
	font: inherit;
	cursor: pointer;
	transition: color 140ms ease-out, transform 140ms ease-out;
	-webkit-tap-highlight-color: transparent;
}
.dock__item:hover { color: var(--text); }
.dock__item:active { transform: scale(0.96); }

.dock__icon {
	display: grid;
	place-items: center;
	width: 34px;
	height: 28px;
	border-radius: 9px;
	transition: background-color 160ms ease-out, box-shadow 160ms ease-out;
}

.dock__label { font-size: 10px; font-weight: 600; letter-spacing: -0.1px; white-space: nowrap; }

.dock__item[aria-selected='true'] { color: var(--accent-strong); }
.dock__item[aria-selected='true'] .dock__icon {
	background: var(--accent-soft);
	box-shadow: inset 0 0 0 1px rgba(255, 107, 44, 0.32);
}
.dock__item[aria-current='page'] .dock__icon { background: var(--accent-soft); box-shadow: inset 0 0 0 1px rgba(255, 107, 44, 0.32); }
.dock__item[aria-current='page'] { color: var(--accent-strong); }

.dock__item--strike { gap: 1px; }
.dock__strike {
	display: grid;
	place-items: center;
	width: 56px;
	height: 56px;
	margin-top: -26px;
	margin-bottom: 2px;
	border-radius: 50%;
	color: #170a03;
	background: radial-gradient(120% 120% at 32% 18%, #ffa06a 0%, var(--accent) 42%, #e0510f 100%);
	border: 3px solid var(--bg);
	box-shadow: 0 12px 26px rgba(255, 107, 44, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.34);
	transition: transform 160ms ease-out, box-shadow 160ms ease-out;
}
.dock__item--strike:hover .dock__strike { box-shadow: 0 14px 30px rgba(255, 107, 44, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.4); }
.dock__item--strike:active .dock__strike { transform: scale(0.94); }
.dock__item--strike[aria-selected='true'] .dock__strike {
	box-shadow: 0 0 0 3px rgba(255, 107, 44, 0.28), 0 14px 30px rgba(255, 107, 44, 0.46);
}
.dock__item--strike .dock__label { color: var(--text); font-weight: 700; }
.dock__item--strike[aria-selected='true'] .dock__label { color: var(--accent-strong); }

@media (max-width: 380px) {
	.dock { padding-inline: 2px; }
	.dock__label { font-size: 9px; }
	.dock__strike { width: 52px; height: 52px; margin-top: -24px; }
}

/* ---------- more sheet ---------- */

.more { display: grid; gap: var(--s4); }
.more[hidden] { display: none; }

.more__head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s3); }
.more__head h2 { font-size: var(--fs-xl); letter-spacing: -0.4px; margin-top: 2px; }

.more__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }

.more__tile {
	display: grid;
	grid-template-columns: auto 1fr;
	grid-template-areas: 'icon title' 'desc desc';
	align-items: center;
	gap: 4px var(--s2);
	padding: var(--s3) var(--s3) var(--s3) var(--s2);
	min-height: 88px;
	text-align: start;
	border: 1px solid var(--border);
	border-radius: var(--r-lg);
	background: var(--surface-2);
	color: var(--text);
	font: inherit;
	cursor: pointer;
	transition: border-color 160ms ease-out, background-color 160ms ease-out, transform 160ms ease-out;
}
.more__tile svg { grid-area: icon; color: var(--accent-strong); }
.more__tile b { grid-area: title; font-size: var(--fs-md); font-weight: 700; }
.more__tile span { grid-area: desc; font-size: 11px; line-height: 1.5; color: var(--faint); }
.more__tile:hover { border-color: var(--border-strong); background: var(--surface-3); }
.more__tile:active { transform: scale(0.985); }

.more__account {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: var(--s3);
	padding-top: var(--s3);
	border-top: 1px solid var(--border);
}
.more__who { display: grid; gap: 1px; }
.more__who b { font-size: var(--fs-md); }
.more__meta { font-size: 11px; color: var(--faint); }

@media (min-width: 1024px) {
	.main { padding-inline: var(--s6) calc(220px + var(--s6)); padding-bottom: var(--s7); }
	.dock {
		top: calc(var(--top-h) + 20px);
		inset-inline: auto;
		inset-inline-end: max(var(--s5), calc((100vw - 1180px) / 2));
		bottom: auto;
		width: 196px;
		grid-template-columns: 1fr;
		gap: 4px;
		padding: var(--s2);
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		min-height: 0;
		box-shadow: var(--sh-1);
		backdrop-filter: none;
	}
	.dock__item {
		grid-auto-flow: column;
		justify-items: start;
		justify-content: start;
		gap: var(--s3);
		padding-inline: var(--s3);
		min-height: 46px;
	}
	.dock__label { font-size: var(--fs-sm); }
	.dock__icon { width: 28px; height: 26px; border-radius: 7px; }
	.dock__item--strike .dock__strike { width: 40px; height: 40px; margin: 0; border-width: 2px; }
	.dock__item--strike .dock__strike svg { width: 19px; height: 19px; }
	.toasts { bottom: var(--s5); padding-inline-end: calc(220px); }
}

@keyframes flash-in {
	from { opacity: 0; transform: translateY(4px); }
	to { opacity: 1; transform: translateY(0); }
}

.anim-in { animation: flash-in 220ms ease-out both; }

/* A hand-turnable sphere of provinces: the ball is CSS, the pins are real 3D transforms. */
.globe3d {
	position: relative;
	height: 300px;
	margin: var(--s4) 0 var(--s3);
	display: grid;
	place-items: center;
	perspective: 900px;
	touch-action: none;
	cursor: grab;
	overflow: hidden;
	border-radius: var(--r4);
	background: radial-gradient(circle at 50% 45%, rgba(90, 150, 255, 0.10), transparent 68%);
}

.globe3d:active { cursor: grabbing; }

.globe3d--empty { height: auto; padding: var(--s4); cursor: default; }

.globe3d__stage {
	position: relative;
	width: 264px;
	height: 264px;
	transform-style: preserve-3d;
	transform: rotateY(var(--spin, 0deg));
	will-change: transform;
}

.globe3d__ball {
	position: absolute;
	inset: 0;
	border-radius: 50%;
	background:
		radial-gradient(circle at 34% 28%, rgba(140, 200, 255, 0.35), transparent 46%),
		radial-gradient(circle at 66% 74%, rgba(10, 20, 40, 0.85), transparent 62%),
		linear-gradient(150deg, #123, #0a1526 62%, #060d18);
	box-shadow: inset 0 0 42px rgba(90, 170, 255, 0.22), 0 0 46px rgba(40, 120, 255, 0.16);
	transform: translateZ(-1px);
	backface-visibility: hidden;
}

.globe3d__ring {
	position: absolute;
	inset: -8px;
	border-radius: 50%;
	border: 1px solid rgba(120, 180, 255, 0.22);
	transform: rotateX(76deg);
	pointer-events: none;
}

.globe3d__pin {
	position: absolute;
	inset: 50% auto auto 50%;
	width: 0;
	height: 0;
	padding: 0;
	border: 0;
	background: none;
	cursor: pointer;
	transform-style: preserve-3d;
	transform: rotateY(var(--theta)) rotateX(var(--phi)) translateZ(132px);
}

.globe3d__dot {
	position: absolute;
	width: 9px;
	height: 9px;
	margin: -4.5px 0 0 -4.5px;
	border-radius: 50%;
	background: #8fd0ff;
	box-shadow: 0 0 0 2px rgba(8, 18, 34, 0.85), 0 0 10px rgba(120, 190, 255, 0.7);
}

.globe3d__pin.is-picked .globe3d__dot {
	background: #ffd166;
	box-shadow: 0 0 0 2px rgba(8, 18, 34, 0.9), 0 0 12px rgba(255, 200, 90, 0.85);
}

.globe3d__label {
	position: absolute;
	transform:
		rotateX(calc(var(--phi) * -1))
		rotateY(calc((var(--theta) + var(--spin, 0deg)) * -1));
	transform-origin: 0 0;
	white-space: nowrap;
	font-size: 10.5px;
	line-height: 1;
	padding: 2px 5px;
	border-radius: 6px;
	color: #dbe8ff;
	background: rgba(6, 14, 26, 0.72);
	pointer-events: none;
	margin: 6px 0 0 6px;
}

.globe3d__pin.is-picked .globe3d__label { color: #ffe6a8; background: rgba(60, 40, 6, 0.8); }

.globe3d__hint {
	position: absolute;
	inset: auto auto 6px 50%;
	transform: translateX(-50%);
	font-size: 11px;
	color: var(--muted, #8ea0b8);
	pointer-events: none;
}

.globe3d__legend {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-bottom: var(--s3);
}

.chip--pick { cursor: pointer; }

.chip--pick.is-picked { background: rgba(255, 209, 102, 0.18); color: #ffe6a8; }

/* The target country's real provinces on the war desk: every region is a button. */
.pmap {
	margin: var(--s4) 0 var(--s3);
	padding: var(--s2);
	border-radius: var(--r4);
	background: radial-gradient(circle at 50% 20%, rgba(90, 150, 255, 0.10), transparent 70%), rgba(8, 16, 30, 0.55);
}

.pmap__svg { display: block; width: 100%; height: auto; max-height: 340px; }

.pmap__prov path {
	fill: rgba(120, 170, 255, 0.16);
	stroke: rgba(150, 200, 255, 0.55);
	stroke-width: 0.7;
	stroke-linejoin: round;
	cursor: pointer;
	transition: fill 120ms ease-out;
}

.pmap__prov:hover path { fill: rgba(140, 190, 255, 0.30); }

.pmap__prov.is-picked path {
	fill: rgba(255, 209, 102, 0.42);
	stroke: #ffd166;
	stroke-width: 1.2;
}

.pmap__dot {
	fill: rgba(120, 170, 255, 0.35);
	stroke: rgba(150, 200, 255, 0.8);
	stroke-width: 1;
	cursor: pointer;
}

.pmap__prov.is-picked .pmap__dot { fill: rgba(255, 209, 102, 0.85); }

.pmap__prov text {
	fill: #dbe8ff;
	font-size: 7px;
	text-anchor: middle;
	dominant-baseline: middle;
	paint-order: stroke;
	stroke: rgba(4, 10, 20, 0.85);
	stroke-width: 1.6px;
	pointer-events: none;
}

.pmap__prov.is-picked text { fill: #ffe6a8; font-weight: 700; }

.globe__siteprov {
	margin-inline-start: 4px;
	font-style: normal;
	font-size: 9px;
	opacity: 0.7;
}

@media (max-width: 520px) {
	/* The game header has to hold the mark, the treasury, the rate, the clock and
	   two buttons at 390px; stacking them by shrinking is what collided before. */
	.topbar { gap: var(--s2); padding-inline: var(--s3); }
	.brand__name { display: none; }
	.hud { gap: 6px; }
	.hud__value { font-size: var(--fs-md); }
	.hud__rate, .hud__clock { font-size: 9px; }
}

@media (max-width: 480px) {
	.globe3d { height: 250px; }
	.globe3d__stage { width: 208px; height: 208px; }
	.globe3d__pin { transform: rotateY(var(--theta)) rotateX(var(--phi)) translateZ(104px); }
	.globe3d__label { font-size: 9.5px; }
}

@media (prefers-reduced-motion: reduce) {
	*, *::before, *::after {
		animation-duration: 0.01ms !important;
		animation-iteration-count: 1 !important;
		transition-duration: 0.01ms !important;
		scroll-behavior: auto !important;
	}
}

/* ------------------------------------------------------------------ rooms */
.lobby {
	min-height: calc(100dvh - var(--top-h));
	padding: var(--s6) var(--s4) var(--s8);
	background:
		radial-gradient(1200px 520px at 78% -12%, rgba(255, 107, 44, 0.10), transparent 70%),
		var(--bg);
}
.lobby__inner { max-width: 1080px; margin: 0 auto; display: grid; gap: var(--s5); }
.lobby__head { display: flex; align-items: center; justify-content: space-between; gap: var(--s4); flex-wrap: wrap; }
.lobby__title { font-size: var(--fs-xl); margin: 0; letter-spacing: -0.01em; }
.lobby__sub { margin: 4px 0 0; color: var(--muted); font-size: var(--fs-sm); }
.sr-only {
	position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
	overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
.btn--small { padding: 6px 12px; font-size: var(--fs-xs); min-height: 32px; }
.card__title { margin: 0 0 var(--s2); font-size: var(--fs-lg); }
.card__hint { margin: var(--s1) 0 0; color: var(--faint); font-size: var(--fs-xs); line-height: 1.7; }
.field__label { font-size: var(--fs-xs); font-weight: 700; color: var(--muted); letter-spacing: 0.02em; }
.field__error { font-size: var(--fs-xs); color: var(--danger); min-height: 16px; }
.rooms-form, .rooms-search { display: grid; gap: var(--s3); margin-top: var(--s3); }
.rooms-search { grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
.chips { display: flex; gap: var(--s2); flex-wrap: wrap; }
.chip {
	display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
	padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border);
	background: var(--surface-2, #16202B); color: var(--muted); font-size: var(--fs-sm);
}
.chip:has(input:checked) { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.chip input { accent-color: var(--accent); }
.select {
	width: 100%; padding: 8px 10px; border-radius: var(--r-sm);
	border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit;
}
.resume {
	display: flex; align-items: center; justify-content: space-between; gap: var(--s4);
	border-color: rgba(61, 220, 151, 0.45); background: linear-gradient(180deg, rgba(61, 220, 151, 0.10), transparent);
	flex-wrap: wrap;
}
.resume__title { font-weight: 700; }
.resume__meta { color: var(--muted); font-size: var(--fs-xs); margin-top: 2px; }
.rooms-list__title { margin: var(--s5) 0 var(--s2); font-size: var(--fs-sm); color: var(--muted); }
.room-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.room-item {
	display: flex; align-items: center; justify-content: space-between; gap: var(--s3);
	padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface);
}
.room-item__name { font-weight: 700; }
.room-item__meta { color: var(--faint); font-size: var(--fs-xs); margin-top: 2px; }
.room-item__side { display: flex; align-items: center; gap: var(--s2); }
.room-item__closed { color: var(--faint); font-size: var(--fs-xs); }
.room-code {
	font-family: var(--font-data); font-size: var(--fs-xs); letter-spacing: 0.18em;
	color: var(--accent-strong); background: var(--accent-soft);
	padding: 3px 8px; border-radius: 6px; direction: ltr;
}
.room-empty { color: var(--faint); font-size: var(--fs-sm); padding: var(--s3) 0; }
.rooms-found {
	display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: var(--s2);
	align-items: center; padding: var(--s3); border: 1px dashed var(--border-strong);
	border-radius: var(--r-sm); margin: var(--s3) 0;
}
.rooms-found__pass { width: 150px; }

.room { display: grid; gap: var(--s4); }
.room__head { display: flex; align-items: center; gap: var(--s3); flex-wrap: wrap; }
.room__name { margin: 0; font-size: var(--fs-lg); }
.room__meta { margin: 4px 0 0; color: var(--muted); font-size: var(--fs-xs); }
.room__meta .num { font-family: var(--font-data); letter-spacing: 0.14em; color: var(--accent-strong); }
.room__rule { margin: 0; color: var(--faint); font-size: var(--fs-xs); line-height: 1.8; }
.room__grid { display: grid; gap: var(--s4); }
.room__chat-btn { position: relative; display: inline-flex; align-items: center; gap: 6px; }
.room__chat-badge {
	min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
	background: var(--accent); color: #fff; font-size: 10px; font-weight: 700;
	display: grid; place-items: center; font-family: var(--font-data);
}
.room__chat-badge[hidden] { display: none; }
.room__foot { display: flex; align-items: center; gap: var(--s3); flex-wrap: wrap; }
.room__problem { color: var(--warn); font-size: var(--fs-xs); }
.room__wait { color: var(--muted); font-size: var(--fs-sm); }
.topbar__spacer { flex: 1 1 auto; }
.seat-list, .room-seat-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.room-seat {
	display: flex; align-items: center; gap: var(--s3);
	padding: var(--s2) var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm);
	background: var(--surface);
}
.room-seat__avatar {
	width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center;
	background: var(--accent-soft); color: var(--accent-strong); font-size: var(--fs-xs); font-weight: 700; flex: none;
}
.room-seat__main { min-width: 0; flex: 1 1 auto; }
.room-seat__name { font-size: var(--fs-sm); font-weight: 700; display: flex; align-items: center; gap: 6px; }
.room-seat__tag { font-size: 10px; padding: 1px 6px; border-radius: 999px; background: var(--accent-soft); color: var(--accent-strong); }
.room-seat__meta { font-size: var(--fs-xs); color: var(--muted); margin-top: 2px; }
.room-seat__country--empty { color: var(--faint); }
.room-seat__action { width: 170px; flex: none; }
.chat-sheet { position: fixed; inset: 0; z-index: 60; display: flex; }
.chat-sheet[hidden] { display: none; }
.chat-sheet__backdrop { position: absolute; inset: 0; background: rgba(4, 8, 12, 0.62); }
.chat-sheet__panel {
	position: relative; margin-left: auto; width: min(430px, 100%); height: 100%;
	display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
	background: var(--surface); border-left: 1px solid var(--border);
	box-shadow: -18px 0 40px rgba(0, 0, 0, 0.45);
}
.chat-sheet__head {
	display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s3);
	padding: var(--s3) var(--s4); border-bottom: 1px solid var(--border);
}
.chat-sheet__title { margin: 0; font-size: var(--fs-md); }
.chat-sheet__sub { margin: 4px 0 0; font-size: 11px; color: var(--faint); }
.chat-sheet__close {
	width: 32px; height: 32px; flex: none; border-radius: 50%; cursor: pointer;
	border: 1px solid var(--border); background: transparent; color: var(--muted);
	font-size: 18px; line-height: 1;
}
.chat-sheet__close:hover { background: var(--surface-2); color: var(--text); }
.chat {
	list-style: none; margin: 0; padding: var(--s3) var(--s4);
	display: flex; flex-direction: column; gap: var(--s2);
	overflow-y: auto; min-height: 0; overscroll-behavior: contain;
}
.chat > :first-child { margin-top: auto; }
.msg { display: flex; gap: var(--s2); align-items: flex-end; }
.msg--mine { flex-direction: row-reverse; }
.msg__avatar {
	width: 28px; height: 28px; flex: none; border-radius: 50%;
	display: grid; place-items: center; font-size: 10px; font-weight: 700;
	background: var(--surface-2); color: var(--muted); border: 1px solid var(--border);
}
.msg--mine .msg__avatar { background: var(--accent-soft); color: var(--accent-strong); border-color: rgba(255, 107, 44, 0.35); }
.msg__main { min-width: 0; display: grid; gap: 3px; max-width: min(100%, 300px); }
.msg__head { display: flex; align-items: baseline; gap: 6px; font-size: 10px; color: var(--faint); }
.msg--mine .msg__head { justify-content: flex-end; }
.msg__name { font-weight: 700; color: var(--muted); }
.msg__country {
	font-size: 10px; padding: 1px 6px; border-radius: 999px;
	background: var(--surface-2); border: 1px solid var(--border);
	color: var(--faint); white-space: nowrap;
}
.msg__time { font-family: var(--font-data); font-size: 10px; }
.msg__bubble {
	margin: 0; padding: 8px 12px; font-size: var(--fs-sm); line-height: 1.75;
	border-radius: 14px 14px 14px 4px; background: var(--surface-2);
	border: 1px solid var(--border); overflow-wrap: anywhere; white-space: pre-wrap;
}
.msg--mine .msg__bubble {
	border-radius: 14px 14px 4px 14px; background: var(--accent-soft);
	border-color: rgba(255, 107, 44, 0.4); color: var(--text);
}
.chat__form {
	display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s2);
	margin: 0; padding: var(--s3) var(--s4); border-top: 1px solid var(--border);
	background: var(--surface);
}
body.chat-open { overflow: hidden; }

@media (max-width: 860px) {
	.room__grid { grid-template-columns: minmax(0, 1fr); }
	.room__head { flex-wrap: wrap; row-gap: var(--s2); }
	.room__id { order: 3; flex: 1 1 100%; min-width: 0; }
	.room__name { overflow-wrap: anywhere; }
	.room__meta { overflow-wrap: anywhere; line-height: 1.9; }
	.room__chat-btn { margin-inline-start: auto; }
	.chat-sheet { align-items: flex-end; }
	.chat-sheet__panel {
		margin-left: 0; width: 100%; height: min(80vh, 620px);
		border-left: 0; border-top: 1px solid var(--border);
		border-radius: var(--r-lg) var(--r-lg) 0 0;
		box-shadow: 0 -18px 40px rgba(0, 0, 0, 0.45);
	}
	.rooms-found { grid-template-columns: minmax(0, 1fr); }
	.rooms-found__pass { width: 100%; }
	.room-seat { flex-wrap: wrap; }
	.room-seat__action { width: 100%; }
	.lobby { padding-top: var(--s5); }
}
`;
