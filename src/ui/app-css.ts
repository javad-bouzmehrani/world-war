/** Screen-level styles for the game app, layered on top of the shared tokens. */
export const APP_CSS = String.raw`
/* ---------- join gate ---------- */

.gate { display: grid; gap: var(--s5); align-items: start; }

.gate__intro { display: grid; gap: var(--s4); }

.gate__title {
	font-size: var(--fs-2xl);
	line-height: 1.1;
	letter-spacing: -0.03em;
	max-width: 15ch;
	text-wrap: balance;
}

.gate__body { color: var(--muted); max-width: 52ch; font-size: var(--fs-md); }

.gate__points { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.gate__points li { display: flex; gap: var(--s3); font-size: var(--fs-sm); color: var(--muted); }
.gate__points li::before {
	content: '';
	flex: none;
	width: 8px; height: 8px;
	margin-top: 9px;
	border-radius: 2px;
	background: var(--accent);
	transform: rotate(45deg);
}

.radar {
	display: none;
	position: relative;
	width: 100%;
	aspect-ratio: 1 / 1;
	max-width: 360px;
	border-radius: 50%;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background:
		radial-gradient(circle at 50% 50%, rgba(255, 107, 44, 0.14), transparent 64%),
		repeating-radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.055) 0 1px, transparent 1px 46px);
	overflow: hidden;
}
.radar::before {
	content: '';
	position: absolute;
	inset: -1px;
	border-radius: 50%;
	background: conic-gradient(from 0deg, transparent 0deg 298deg, rgba(255, 107, 44, 0.34) 356deg, transparent 360deg);
	animation: sweep 4.6s linear 3;
}
.radar__blip {
	position: absolute;
	width: 8px; height: 8px;
	border-radius: 50%;
	background: var(--accent);
	box-shadow: 0 0 0 4px rgba(255, 107, 44, 0.18);
}
.radar__blip--b { top: 62%; left: 30%; background: var(--info); box-shadow: 0 0 0 4px rgba(90, 184, 255, 0.16); }
.radar__blip--c { top: 30%; left: 68%; background: var(--ok); box-shadow: 0 0 0 4px rgba(61, 220, 151, 0.16); }

@keyframes sweep { to { transform: rotate(360deg); } }

.gate__card { display: grid; gap: var(--s4); padding: var(--s5) var(--s4); }
.gate__card-head { display: grid; gap: 6px; }
.gate__card-head h2 { font-size: var(--fs-lg); }

.join-form { display: grid; gap: var(--s3); }

.btn--google {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: var(--s2);
	background: #ffffff;
	border-color: transparent;
	color: #1a1a1a;
	font-weight: 700;
}
.btn--google:hover:not(:disabled) { background: #f1f1f1; border-color: transparent; color: #1a1a1a; }
.btn__icon { flex: none; }

.gate__more { display: grid; gap: var(--s2); }
.gate__more > summary {
	cursor: pointer;
	font-size: var(--fs-xs);
	color: var(--muted);
	list-style: none;
	padding: 2px 0;
}
.gate__more > summary::-webkit-details-marker { display: none; }
.gate__more > summary::before { content: '＋ '; }
.gate__more[open] > summary::before { content: '− '; }
.gate__more .join-form { margin-top: var(--s3); }

.frontline { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); }
.frontline__cell {
	padding: var(--s3);
	border: 1px solid var(--border);
	border-radius: var(--r-sm);
	background: rgba(255, 255, 255, 0.02);
}
.frontline__value { font-family: var(--font-data); font-size: var(--fs-lg); font-weight: 700; }
.frontline__label { font-size: 11px; color: var(--faint); }

.live-line {
	display: flex;
	align-items: center;
	gap: var(--s2);
	min-width: 0;
	padding: 8px var(--s3);
	border: 1px solid rgba(255, 107, 44, 0.28);
	border-radius: var(--r-sm);
	background: rgba(255, 107, 44, 0.07);
	font-size: var(--fs-xs);
	color: var(--text);
}
.live-line__dot {
	flex: none;
	width: 7px; height: 7px;
	border-radius: 50%;
	background: var(--accent);
	box-shadow: 0 0 0 4px rgba(255, 107, 44, 0.16);
	animation: pulse 2.4s ease-in-out infinite;
}
.live-line__label { flex: none; font-weight: 700; color: var(--accent-strong); }
.live-line__text {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--muted);
}
@keyframes pulse { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) {
	.live-line__dot { animation: none; }
}

.site-foot {
	display: flex;
	align-items: center;
	gap: var(--s3);
	flex-wrap: wrap;
	max-width: 1180px;
	margin-inline: auto;
	padding: var(--s4) var(--s4) calc(var(--nav-h) + var(--s4));
	border-top: 1px solid var(--border);
	font-size: var(--fs-xs);
	color: var(--faint);
}
.site-foot__spacer { flex: 1 1 auto; }
.site-foot__link { color: var(--muted); text-decoration: none; padding: 6px 2px; border-radius: 6px; }
.site-foot__link:hover { color: var(--text); }
.site-foot__link:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

@media (min-width: 900px) {
	.gate { grid-template-columns: minmax(0, 1fr) 440px; gap: var(--s7); padding-top: var(--s4); }
	.radar { display: block; margin-top: var(--s2); }
	.gate__card { position: sticky; top: calc(var(--top-h) + 24px); }
}

/* ---------- screen scaffolding ---------- */

.screen { display: grid; gap: var(--s4); }

.screen-head { display: grid; gap: var(--s3); }
.screen-head h1 { font-size: var(--fs-xl); letter-spacing: -0.02em; }
.screen-head p { font-size: var(--fs-sm); color: var(--muted); max-width: 62ch; }

@media (min-width: 720px) {
	.screen-head { grid-template-columns: 1fr auto; align-items: end; gap: var(--s4); }
}

/* ---------- command ---------- */

.hero {
	position: relative;
	overflow: hidden;
	padding: var(--s5) var(--s4);
	border-radius: var(--r-lg);
	border: 1px solid rgba(255, 107, 44, 0.34);
	background:
		radial-gradient(130% 130% at 100% 0%, rgba(255, 107, 44, 0.18), transparent 56%),
		linear-gradient(180deg, #141C26, #0E141B);
	box-shadow: var(--sh-1);
}

.hero__money {
	margin: 6px 0 2px;
	font-family: var(--font-data);
	font-size: clamp(27px, 7.8vw, 46px);
	font-weight: 700;
	letter-spacing: -0.02em;
	unicode-bidi: isolate;
	line-height: 1.15;
}

.hero__line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--s2); font-size: var(--fs-sm); color: var(--muted); }

.live-dot {
	width: 7px; height: 7px;
	border-radius: 50%;
	background: var(--ok);
	box-shadow: 0 0 0 0 rgba(61, 220, 151, 0.45);
	animation: live 2.4s ease-out infinite;
}
@keyframes live {
	0% { box-shadow: 0 0 0 0 rgba(61, 220, 151, 0.45); }
	70% { box-shadow: 0 0 0 7px rgba(61, 220, 151, 0); }
	100% { box-shadow: 0 0 0 0 rgba(61, 220, 151, 0); }
}

.hero__actions { display: flex; gap: var(--s2); margin-top: var(--s4); flex-wrap: wrap; }
.hero__actions .btn { flex: 1 1 140px; }
.hero::after {
	content: '';
	position: absolute;
	inset: 9px;
	border-radius: calc(var(--r-lg) - 7px);
	border: 1px solid rgba(255, 255, 255, 0.045);
	pointer-events: none;
}
.hero::before {
	content: '';
	position: absolute;
	top: 0;
	inset-inline-start: var(--s4);
	width: 46px;
	height: 2px;
	background: linear-gradient(90deg, var(--accent), transparent);
}

.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); margin-top: var(--s4); }
.stat { padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(255, 255, 255, 0.02); }
.stat__label { display: block; font-size: 11px; color: var(--faint); }
.stat__value { font-family: var(--font-data); font-size: var(--fs-lg); font-weight: 700; line-height: 1.3; }

@media (min-width: 720px) {
	.stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.hero__actions { justify-content: flex-start; }
	.hero__actions .btn { flex: 0 0 auto; }
}

.cmd-grid { display: grid; gap: var(--s4); }
@media (min-width: 900px) { .cmd-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; } }

/* ---------- list rows ---------- */

.rows { display: grid; }
.row { display: flex; align-items: center; gap: var(--s3); padding: var(--s3) 0; border-bottom: 1px solid var(--border); }
.row:last-child { border-bottom: 0; padding-bottom: 0; }
.row:first-child { padding-top: 0; }

.row__flag {
	flex: none;
	width: 40px; height: 38px;
	display: grid;
	place-items: center;
	overflow: hidden;
	white-space: nowrap;
	font-size: 18px;
	line-height: 1;
	border-radius: var(--r-sm);
	background: var(--surface-2);
	border: 1px solid var(--border);
}

.row__main { flex: 1; min-width: 0; display: grid; gap: 6px; }
.row__title { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: var(--fs-sm); font-weight: 700; min-width: 0; line-height: 1.45; }
.row__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row__meta { font-size: var(--fs-xs); color: var(--faint); display: flex; gap: 8px; flex-wrap: wrap; min-width: 0; line-height: 1.5; }
.row__meta > span { min-width: 0; }
.row__end { flex: none; display: flex; align-items: center; gap: var(--s2); }

.row .bar { margin-top: 4px; }

/* ---------- globe ---------- */

.globe {
	position: relative;
	margin-bottom: var(--s4);
	border-radius: var(--r-lg);
	overflow: hidden;
	border: 1px solid rgba(90, 184, 255, 0.18);
	background:
		radial-gradient(120% 90% at 28% 8%, #12283c 0%, #0a1522 55%, #060c14 100%);
	box-shadow: var(--sh-1), inset 0 0 70px rgba(20, 70, 120, 0.35);
}
.globe__canvas { display: block; width: 100%; height: 380px; touch-action: none; cursor: grab; }
.globe__zoom { position: absolute; top: var(--s3); inset-inline-end: var(--s3); display: grid; gap: 6px; z-index: 3; }
.globe__radar { position: absolute; width: 136px; height: 136px; margin: -68px 0 0 -68px; z-index: 4; pointer-events: none; }
.globe__radar[hidden] { display: none; }
.globe__radarpad { position: absolute; inset: 0; }
.globe__arrow {
	position: absolute;
	width: 28px;
	height: 28px;
	display: grid;
	place-items: center;
	border-radius: 50%;
	border: 1px solid rgba(110, 231, 183, 0.65);
	background: rgba(6, 22, 18, 0.78);
	color: #6ee7b7;
	font-size: 11px;
	line-height: 1;
	pointer-events: auto;
	cursor: pointer;
	backdrop-filter: blur(4px);
}
.globe__arrow:active { transform: scale(0.9); }
.globe__arrow.is-n { left: 50%; top: 0; margin-inline-start: -14px; }
.globe__arrow.is-s { left: 50%; bottom: 0; margin-inline-start: -14px; }
.globe__arrow.is-e { right: 0; top: 50%; margin-top: -14px; }
.globe__arrow.is-w { left: 0; top: 50%; margin-top: -14px; }
.globe__radaract {
	position: absolute;
	transform: translateX(-50%);
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 6px 10px;
	border-radius: 999px;
	background: rgba(6, 14, 22, 0.86);
	border: 1px solid rgba(110, 231, 183, 0.3);
	z-index: 5;
	pointer-events: auto;
	backdrop-filter: blur(6px);
	white-space: nowrap;
}
.globe__radaract[hidden] { display: none; }
.globe__radarbtn {
	width: 38px;
	height: 38px;
	display: grid;
	place-items: center;
	border-radius: 50%;
	font-size: 16px;
	line-height: 1;
	cursor: pointer;
	border: 1px solid transparent;
}
.globe__radarbtn.is-ok { background: #34d399; border-color: #6ee7b7; color: #04140f; }
.globe__radarbtn.is-no { background: rgba(9, 12, 20, 0.86); border-color: rgba(248, 113, 113, 0.75); color: #f87171; }
.globe__radarbtn:disabled { opacity: 0.4; cursor: not-allowed; }
.globe__radarbtn:active:not(:disabled) { transform: scale(0.94); }
.globe__zoombtn { width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--border); background: rgba(9, 12, 20, 0.72); color: var(--text); font-size: 17px; line-height: 1; backdrop-filter: blur(6px); cursor: pointer; }
.globe__zoombtn:active { transform: scale(0.96); }
.globe__zoombtn--reset { font-size: 14px; }
.globe__hud { position: absolute; top: var(--s3); inset-inline-start: var(--s3); display: flex; gap: 6px; z-index: 2; }
.globe__stat {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 3px 9px;
	border-radius: 999px;
	font-size: var(--fs-xs);
	color: var(--muted);
	background: rgba(8, 14, 22, 0.72);
	border: 1px solid rgba(90, 184, 255, 0.18);
}
.globe__stat b { font-family: var(--font-data); color: var(--text); font-weight: 700; }
.globe__wheel {
	position: absolute;
	width: 0;
	height: 0;
	z-index: 6;
	pointer-events: none;
}
.globe__wheel[hidden] { display: none; }
.globe__wheelcore {
	position: absolute;
	inset-inline-start: 0;
	top: 0;
	transform: translate(-50%, -50%);
	display: grid;
	place-items: center;
	width: 58px;
	height: 58px;
	padding: 0 6px;
	border-radius: 50%;
	font-size: 9.5px;
	line-height: 1.25;
	text-align: center;
	color: #e7f2ff;
	background: rgba(8, 16, 28, 0.82);
	border: 1px solid rgba(90, 184, 255, 0.34);
	box-shadow: 0 12px 30px rgba(4, 10, 18, 0.6);
	backdrop-filter: blur(8px);
	pointer-events: none;
}
.globe__wheelbtn {
	position: absolute;
	inset-inline-start: var(--wx, 0);
	top: var(--wy, 0);
	transform: translate(-50%, -50%);
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	padding: 0;
	border-radius: 50%;
	border: 1px solid rgba(148, 180, 214, 0.35);
	background: rgba(10, 18, 30, 0.9);
	color: #e8f1fb;
	cursor: pointer;
	pointer-events: auto;
	box-shadow: 0 8px 20px rgba(3, 8, 16, 0.55);
	backdrop-filter: blur(6px);
	animation: globeWheelIn 150ms ease-out both;
}
.globe__wheelbtn svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.globe__wheelbtn:active { transform: translate(-50%, -50%) scale(0.92); }
.globe__wheelbtn.is-strike { color: #fda4a4; border-color: rgba(248, 113, 113, 0.55); }
.globe__wheelbtn.is-gold { color: #fbd38d; border-color: rgba(234, 179, 8, 0.5); }
.globe__wheelbtn.is-ok { color: #86efac; border-color: rgba(52, 211, 153, 0.5); }
.globe__wheelbtn.is-calm { color: #93c5fd; border-color: rgba(96, 165, 250, 0.5); }
.globe__wheelbtn.is-ghost { color: #cbd5e1; }
@keyframes globeWheelIn {
	from { opacity: 0; transform: translate(-50%, -50%) scale(0.7); }
	to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
	.globe__wheelbtn { animation: none; }
}
.globe__focusbar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 4px 10px;
	padding: 8px var(--s3);
	position: relative;
	z-index: 2;
	background: linear-gradient(180deg, rgba(14, 30, 48, 0.94), rgba(8, 16, 26, 0.94));
	border-block: 1px solid rgba(90, 184, 255, 0.22);
}
.globe__focusbar[hidden] { display: none; }
.globe__focusname { font-size: var(--fs-xs); font-weight: 700; color: #dbeafe; line-height: 1.7; }
.globe__focusmeta { font-size: 10.5px; color: rgba(180, 205, 225, 0.75); line-height: 1.7; }
.globe__focusbar .globe__buy { flex: 0 0 auto; margin-inline-start: auto; }
.globe__sites {
	flex: 1 0 100%;
	display: flex;
	gap: 5px;
	overflow-x: auto;
	padding-bottom: 2px;
	scrollbar-width: none;
	-webkit-overflow-scrolling: touch;
}
.globe__sites::-webkit-scrollbar { display: none; }
.globe__site {
	appearance: none;
	flex: 0 0 auto;
	display: inline-flex;
	align-items: center;
	gap: 5px;
	max-width: 200px;
	border: 1px solid rgba(90, 184, 255, 0.2);
	background: rgba(12, 26, 42, 0.7);
	color: #dbeafe;
	font: inherit;
	font-size: 10.5px;
	line-height: 1;
	padding: 6px 9px;
	border-radius: 999px;
	cursor: pointer;
	white-space: nowrap;
}
.globe__site i { flex: none; width: 7px; height: 7px; border-radius: 999px; }
.globe__site span { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.globe__site:active { border-color: rgba(90, 184, 255, 0.5); }
.globe__site.is-silo { border-color: rgba(74, 222, 128, 0.45); }
.globe__legend {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
	padding: 0 var(--s3);
	margin: 6px 0 0;
	position: relative;
	z-index: 2;
}
.globe__key {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 10.5px;
	color: #c6d8e8;
	background: rgba(8, 14, 22, 0.72);
	border: 1px solid rgba(255, 255, 255, 0.06);
}
.globe__key i { width: 8px; height: 8px; border-radius: 2px; }
.globe__hint {
	margin: 6px 0 0;
	padding-bottom: var(--s3);
	text-align: center;
	font-size: 11px;
	color: rgba(180, 205, 225, 0.55);
}
.globe__traffic {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--s2);
	padding: 8px var(--s3) var(--s3);
	position: relative;
	z-index: 2;
}
.globe__filters { display: flex; flex-wrap: wrap; gap: 5px; }
.globe__chip {
	appearance: none;
	border: 1px solid rgba(90, 184, 255, 0.22);
	background: rgba(8, 14, 22, 0.72);
	color: rgba(190, 212, 232, 0.62);
	font: inherit;
	font-size: 10.5px;
	line-height: 1;
	padding: 6px 9px;
	border-radius: 999px;
	cursor: pointer;
	transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.globe__chip.is-on {
	color: #e8f4ff;
	border-color: rgba(90, 184, 255, 0.55);
	background: rgba(30, 79, 122, 0.55);
	box-shadow: inset 0 0 8px rgba(90, 184, 255, 0.18);
}
.globe__chip::before {
	content: '';
	display: inline-block;
	width: 5px;
	height: 5px;
	border-radius: 50%;
	margin-inline-end: 5px;
	background: currentColor;
	opacity: 0.7;
}
.globe__chip.is-on::before { opacity: 1; }
.globe__sat { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 6px; margin-inline-start: auto; min-width: 0; flex: 1 1 100%; }
.globe__satnote { display: block; flex: 1 1 100%; font-size: 10.5px; line-height: 1.8; color: rgba(180, 205, 225, 0.6); }
.globe__satnote.is-live { color: #6ee7b7; }
.globe__buy {
	flex: 1 1 46%;
	appearance: none;
	border: 1px solid rgba(255, 138, 61, 0.45);
	background: rgba(255, 138, 61, 0.12);
	color: #ffbb8a;
	font: inherit;
	font-size: 10.5px;
	padding: 6px 10px;
	border-radius: 999px;
	cursor: pointer;
}
.globe__buy:disabled { opacity: 0.5; cursor: default; }
.globe__ship {
	display: grid;
	gap: var(--s2);
	margin: 0 var(--s3) var(--s3);
	padding-top: var(--s3);
	border-top: 1px solid rgba(90, 184, 255, 0.12);
}
.globe__ship[data-built='1'] { display: grid; }
.globe__shiptitle { margin: 0; line-height: 1.7; font-size: 11px; letter-spacing: 0.04em; color: rgba(180, 205, 225, 0.7); }
.globe__shipgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); }
.globe__shipgrid select,
.globe__shipgrid input {
	width: 100%;
	min-width: 0;
	background: rgba(8, 14, 22, 0.8);
	border: 1px solid rgba(90, 184, 255, 0.18);
	border-radius: var(--r-sm, 8px);
	color: inherit;
	font: inherit;
	font-size: 12px;
	padding: 8px;
}
.globe__send { justify-self: start; font-size: 12px; padding: 8px 14px; }
.globe__shipnote { margin: 0; font-size: 10.5px; line-height: 1.7; color: rgba(180, 205, 225, 0.5); }
@media (max-width: 380px) { .globe__shipgrid { grid-template-columns: 1fr; } }
@media (min-width: 900px) { .globe__canvas { height: 440px; } }

/* ---------- map ---------- */

.map-tools { display: grid; gap: var(--s2); }
.map-groups { display: grid; gap: var(--s4); }
.radar { display: grid; gap: var(--s2); }
.map-group h3 { font-size: var(--fs-sm); color: var(--muted); line-height: 1.5; margin-bottom: var(--s2); display: flex; align-items: center; gap: var(--s2); }
.map-group h3 .count { font-family: var(--font-data); color: var(--faint); font-size: var(--fs-xs); }

/* ---------- shop ---------- */

.segmented { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none; }
.segmented::-webkit-scrollbar { display: none; }
.seg {
	flex: none;
	min-height: 40px;
	padding: 0 var(--s4);
	border-radius: 999px;
	border: 1px solid var(--border);
	background: transparent;
	color: var(--muted);
	font-size: var(--fs-xs);
	font-weight: 700;
	cursor: pointer;
	transition: background-color 140ms ease-out, color 140ms ease-out, border-color 140ms ease-out;
}
.seg:hover { color: var(--text); border-color: var(--border-strong); }
.seg[aria-pressed='true'] { background: var(--accent-soft); border-color: rgba(255, 107, 44, 0.45); color: var(--accent-strong); }

.shop-grid { display: grid; gap: var(--s3); }
@media (min-width: 760px) { .shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

.item { display: grid; gap: var(--s3); padding: var(--s4); }
.item__head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s2); }
.item__head > div { min-width: 0; }
.item__name { font-size: var(--fs-md); font-weight: 700; overflow-wrap: anywhere; }
.item__en { font-size: var(--fs-xs); color: var(--faint); font-family: var(--font-data); overflow-wrap: anywhere; }
.item__foot > div { min-width: 0; }
.item__foot .btn { white-space: normal; line-height: 1.4; }
.item__stat { font-size: var(--fs-sm); color: var(--muted); }
.item__stat b { color: var(--text); font-family: var(--font-data); font-weight: 700; }
.item__foot { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s2) var(--s3); align-items: center; }
.item__foot .btn { grid-column: 1 / -1; }
.item__price { font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; }
.item__owned { font-size: var(--fs-xs); color: var(--faint); }

.stepper { display: inline-flex; align-items: center; border: 1px solid var(--border-strong); border-radius: var(--r-sm); overflow: hidden; }
.stepper button {
	width: 38px; height: 40px;
	border: 0;
	background: var(--surface-2);
	color: var(--text);
	font-size: 18px;
	line-height: 1;
	cursor: pointer;
	transition: background-color 140ms ease-out;
}
.stepper button:hover:not(:disabled) { background: var(--surface-3); }
.stepper button:disabled { opacity: 0.4; cursor: not-allowed; }
.stepper output { min-width: 40px; text-align: center; font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; }

/* ---------- battles ---------- */

.battle { display: grid; gap: 6px; padding: var(--s3) 0; border-bottom: 1px solid var(--border); }
.battle:last-child { border-bottom: 0; }
.battle__top { display: flex; align-items: center; gap: var(--s2); flex-wrap: wrap; justify-content: space-between; }
.battle__who { display: flex; align-items: center; gap: var(--s2); font-size: var(--fs-sm); font-weight: 700; min-width: 0; }
.battle__meta { font-size: var(--fs-xs); color: var(--faint); display: flex; gap: var(--s3); flex-wrap: wrap; }

/* ---------- leaderboard ---------- */

.board { display: grid; }
.board__row { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: var(--s3); padding: var(--s3) 0; border-bottom: 1px solid var(--border); }
.board__row:last-child { border-bottom: 0; }
.board__row--me { background: var(--accent-soft); margin-inline: calc(var(--s3) * -1); padding-inline: var(--s3); border-radius: var(--r-sm); border-bottom-color: transparent; }
.board__rank { font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; color: var(--faint); text-align: center; }
.board__rank--top { color: var(--warn); }
.board__name { font-size: var(--fs-sm); font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.board__sub { font-size: var(--fs-xs); color: var(--faint); }
.board__money { font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; text-align: end; }

/* ---------- attack sheet ---------- */

.sheet__body { display: grid; gap: var(--s4); }
.site-sheet { display: grid; gap: var(--s2); }
.site-sheet__kind {
	justify-self: start;
	font-size: 10.5px;
	padding: 3px 9px;
	border-radius: 999px;
	color: #dbeafe;
	background: rgba(90, 184, 255, 0.14);
	border: 1px solid rgba(90, 184, 255, 0.28);
}
.meter { height: 6px; border-radius: 999px; background: rgba(148, 163, 184, 0.22); overflow: hidden; }
.meter span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #f87171, #facc15 45%, #34d399); }
.sheet__country { display: flex; align-items: center; gap: var(--s3); }
.sheet__flag { font-size: 30px; line-height: 1; }
.sheet__h { font-size: var(--fs-lg); font-weight: 800; }

.picks { display: grid; gap: var(--s2); }
.pick {
	display: flex;
	align-items: center;
	gap: var(--s3);
	width: 100%;
	padding: var(--s3);
	text-align: start;
	border: 1px solid var(--border);
	border-radius: var(--r-sm);
	background: var(--surface-2);
	color: var(--text);
	cursor: pointer;
	transition: border-color 140ms ease-out, background-color 140ms ease-out;
}
.pick:hover { border-color: var(--border-strong); }
.pick[aria-checked='true'] { border-color: var(--accent); background: var(--accent-soft); }
.pick__main { flex: 1; min-width: 0; }
.pick__name { font-size: var(--fs-sm); font-weight: 700; }
.pick__meta { font-size: var(--fs-xs); color: var(--faint); }

.dial { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(255, 255, 255, 0.02); }
.dial__value { font-family: var(--font-data); font-size: var(--fs-lg); font-weight: 700; }

.result { display: grid; gap: var(--s3); animation: flash-in 240ms ease-out both; }
.result__title { font-size: var(--fs-xl); font-weight: 800; letter-spacing: -0.02em; }
.result__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); }
.result__cell { padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(255, 255, 255, 0.02); }
.result__label { font-size: 11px; color: var(--faint); }
.result__value { font-family: var(--font-data); font-size: var(--fs-lg); font-weight: 700; }
.result--captured { border-color: rgba(61, 220, 151, 0.45); background: var(--ok-soft); border-radius: var(--r-lg); padding: var(--s4); }

/* ---------- footer / account ---------- */

.account { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); flex-wrap: wrap; }
.account__name { font-size: var(--fs-sm); font-weight: 700; }

/* ---------- shared blocks for the state and industry desks ---------- */

.cards { display: grid; gap: var(--s3); }
.card--compact { padding: var(--s4); display: grid; gap: var(--s2); align-content: start; }
.card--glow { border-color: rgba(90, 184, 255, 0.35); box-shadow: 0 0 24px rgba(90, 184, 255, 0.12); }
.card__head { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); flex-wrap: wrap; }
.card__head h2, .card__head h3 { font-size: var(--fs-md); font-weight: 700; letter-spacing: -0.01em; min-width: 0; }
.card__foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--s2) var(--s3); margin-top: var(--s2); }
.card__foot > * { min-width: 0; }
.section-head { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); letter-spacing: 0.02em; margin: var(--s4) 0 var(--s2); }
.rows { display: grid; gap: var(--s2); }
.row--tight { padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(255, 255, 255, 0.02); }
.muted { color: var(--muted); font-size: var(--fs-xs); line-height: 1.7; }
.warn-text { color: var(--warn, #FFB454); font-size: var(--fs-xs); }
.warn { color: var(--warn, #FFB454); }
/* The daily dial of a factory: − number + in one row. */
.row__actions { display: flex; align-items: center; gap: var(--s2); margin-top: var(--s2); flex-wrap: wrap; }
.row__actions .num { font-size: var(--fs-xs); color: var(--muted); min-width: 78px; text-align: center; }

.badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700; background: rgba(255, 255, 255, 0.06); color: var(--muted); white-space: nowrap; }
.badge--ok { background: var(--ok-soft); color: var(--ok); }
.badge--warn { background: rgba(255, 180, 84, 0.14); color: #FFB454; }
.badge--danger { background: rgba(255, 107, 107, 0.14); color: #FF6B6B; }
.chip--danger { color: #FF6B6B; border-color: rgba(255, 107, 107, 0.3); }
/* What one unit of hardware eats from the warehouse, in one wrapped row. */
.line-needs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: var(--s2); }
/* Keep the tight card rows padded at the edges, whichever child they are. */
.row--tight:first-child, .row--tight:last-child { padding: var(--s3); }
/* The country's factories, one tight row each. */
.factory-list { display: grid; gap: 6px; margin-top: var(--s2); }
.row--tight .row__main { flex: 1 1 auto; }
.row--tight .row__meta { flex: 1 1 auto; }
/* The price tag on a factory row: the number is the thing being decided. */
.price { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; min-width: 0; }
.price__num { font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; color: var(--text); white-space: nowrap; }
.price__hint { font-size: 10px; color: var(--muted); white-space: nowrap; }
.row__title .badge { margin-inline-start: 6px; }
@media (max-width: 480px) {
	.row--tight { flex-wrap: wrap; }
	.row--tight .row__end { width: 100%; justify-content: space-between; margin-top: 6px; }
	.price { align-items: flex-start; }
}

.form-row { display: flex; gap: var(--s2); align-items: center; margin-top: var(--s2); flex-wrap: wrap; }
.form-row > .input { flex: 1 1 140px; min-width: 0; }
.form-row--split > .field { flex: 1 1 120px; }
.label { display: block; font-size: 11px; font-weight: 600; color: var(--muted); margin: var(--s3) 0 4px; }
.check { display: flex; align-items: center; gap: var(--s2); margin-top: var(--s3); font-size: var(--fs-xs); color: var(--muted); }
.input--qty { width: 68px; flex: 0 0 68px; text-align: center; font-family: var(--font-data); }
.input--area { width: 100%; resize: vertical; min-height: 70px; margin-top: var(--s2); line-height: 1.7; }
.range { width: 100%; accent-color: var(--accent); margin-top: var(--s2); }
.callout { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding: var(--s3) var(--s4); border: 1px solid rgba(61, 220, 151, 0.28); background: var(--ok-soft); border-radius: var(--r-sm); font-size: var(--fs-xs); margin-top: var(--s3); }
.callout strong { font-family: var(--font-data); font-size: var(--fs-md); }

/* parliament */

.seats { display: flex; height: 16px; border-radius: 999px; overflow: hidden; margin: var(--s3) 0 var(--s2); border: 1px solid var(--border); }
.seat { height: 100%; }
.seat--liberal, .dot--liberal { background: #5AB8FF; }
.seat--conservative, .dot--conservative { background: #7E92FF; }
.seat--nationalist, .dot--nationalist { background: #FFB454; }
.seat--religious, .dot--religious { background: #B78BFF; }
.seat--technocrat, .dot--technocrat { background: #3DDC97; }
.seat--other, .dot--other { background: var(--faint); }
.legend { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px; margin-top: var(--s2); }
.legend__item { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--muted); }
.legend__name { flex: 1; }
.legend__seats { font-family: var(--font-data); color: var(--text); }
.dot { width: 9px; height: 9px; border-radius: 3px; flex: 0 0 9px; }

.laws { display: grid; gap: var(--s3); }
.law { padding: var(--s4); border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); display: grid; gap: 6px; }
.law__head { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); flex-wrap: wrap; }
.law__head h3 { min-width: 0; font-size: var(--fs-sm); font-weight: 700; overflow-wrap: anywhere; }
.law__desc { font-size: var(--fs-xs); color: var(--muted); line-height: 1.7; }
.law__foot { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); margin-top: var(--s1); }

/* commodities */

.commodities { display: grid; gap: var(--s3); }
.commodity { padding: var(--s4); border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); display: grid; gap: var(--s3); }
.commodity__head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s3); }
.commodity__name { font-size: var(--fs-sm); font-weight: 700; }
.commodity__meta { font-size: 11px; color: var(--faint); margin-top: 2px; }
.commodity__price { display: grid; justify-items: end; gap: 2px; }
.price { font-family: var(--font-data); font-size: var(--fs-sm); font-weight: 700; }
.commodity__foot { display: flex; align-items: center; gap: var(--s2); flex-wrap: wrap; }
.commodity__foot .btn { flex: 1 1 auto; }
.commodity--on { border-color: rgba(255, 107, 44, 0.5); box-shadow: inset 0 0 0 1px rgba(255, 107, 44, 0.22); }
.commodity__book { display: flex; gap: var(--s3); flex-wrap: wrap; font-size: 11px; color: var(--faint); }
.commodity__book b { font-family: var(--font-data); color: var(--text); font-weight: 700; }
.seg--on { background: var(--accent-soft); border-color: rgba(255, 107, 44, 0.45); color: var(--accent-strong); }
.exchange__wallet { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); margin-top: var(--s3); }
.exchange__wallet > div { display: grid; gap: 2px; padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-2); font-size: 11px; min-width: 0; }
.exchange__wallet strong { font-family: var(--font-data); font-size: var(--fs-sm); }
.exchange .book { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); margin-top: var(--s3); }
.book__side { display: grid; gap: 4px; min-width: 0; align-content: start; }
.book__head, .book__row { display: grid; grid-template-columns: 1fr auto auto; gap: 8px; font-size: 11px; }
.book__head { color: var(--faint); border-bottom: 1px solid var(--border); padding-bottom: 4px; }
.book__row { font-family: var(--font-data); padding: 3px 0; }
.book__row--bid .book__price { color: var(--ok); }
.book__row--ask .book__price { color: #FF8A5B; }
.book__empty { margin: 0; font-size: 11px; color: var(--faint); }
.book__spread { margin-top: var(--s2); font-size: 11px; color: var(--faint); }
.requests { display: grid; gap: var(--s2); }
.request { display: grid; gap: 6px; padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-2); }
.request__head { display: flex; align-items: center; gap: var(--s2); }
.request__name { font-weight: 700; }
.request__price { margin-inline-start: auto; font-family: var(--font-data); color: var(--text); }
.request__blocked { margin-top: 4px; font-size: 10.5px; line-height: 1.7; color: rgba(248, 113, 113, 0.9); }
.request__meta { font-size: 11px; color: var(--faint); }
.request__act { display: grid; grid-template-columns: 90px 1fr auto; gap: 6px; align-items: center; }
.request__act .input { min-width: 0; }
.request__act .btn { white-space: nowrap; }
@media (max-width: 420px) {
	.request__act { grid-template-columns: 1fr 1fr; }
	.request__act .btn { grid-column: 1 / -1; }
}
.exchange__form { display: grid; gap: var(--s2); margin-top: var(--s3); }
.exchange__form .field { display: grid; gap: 4px; font-size: 11px; color: var(--faint); }
.exchange__form .form-row { margin-top: 0; }
.mode-picks { display: grid; gap: 6px; margin-top: var(--s2); }
.mode-picks__label { font-size: 11px; color: var(--faint); }
.mode-pick { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-2); cursor: pointer; }
.mode-pick input { width: 16px; height: 16px; margin-top: 2px; accent-color: var(--accent); }
.mode-pick__body { display: grid; gap: 2px; font-size: 12px; }
.mode-pick__body small { color: var(--faint); font-size: 10.5px; }
.mode-pick--on { border-color: var(--accent); }
@media (max-width: 420px) {
	.exchange .book { grid-template-columns: 1fr; }
	.exchange__wallet { grid-template-columns: 1fr; }
}
.trend { font-size: 11px; font-family: var(--font-data); }
.trend--up { color: var(--ok); }
.trend--down { color: #FF6B6B; }
.trend--flat { color: var(--faint); }

.bar--ok span { background: var(--ok); }
.bar { margin-top: 6px; }

/* war desk */

.province { border: 1px solid var(--border); border-radius: var(--r-sm); padding: var(--s2) var(--s3); background: rgba(255, 255, 255, 0.02); margin-top: var(--s2); }
.province summary { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); cursor: pointer; font-size: var(--fs-xs); font-weight: 600; list-style: none; }
.province summary > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.province summary > span:last-child { flex: none; }
.province summary::-webkit-details-marker { display: none; }
.asset {
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	grid-template-areas: 'name health' 'bar bar';
	align-items: center;
	gap: 5px var(--s2);
	padding: 7px 0;
	border-top: 1px dashed var(--border);
}
.asset__name { grid-area: name; min-width: 0; overflow: hidden; font-size: 11px; line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
.asset__health { grid-area: health; font-size: 11px; font-family: var(--font-data); color: var(--faint); text-align: end; }
.asset > .btn { grid-area: health; justify-self: end; }
.asset .bar { grid-area: bar; margin-top: 0; }

/* events */

.event { border-color: rgba(255, 180, 84, 0.28); }
.choices { display: grid; gap: var(--s2); margin-top: var(--s2); }
.choice { display: grid; gap: 3px; text-align: start; padding: var(--s3); border: 1px solid var(--border-strong); border-radius: var(--r-sm); background: var(--surface-3); color: var(--text); cursor: pointer; transition: border-color 140ms ease-out, transform 140ms ease-out; }
.choice:hover { border-color: var(--accent); transform: translateY(-1px); }
.choice__label { font-size: var(--fs-xs); font-weight: 700; }
.choice__meta { font-size: 10.5px; color: var(--faint); }

.vote-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: var(--s2); }
.vote-row .btn { flex: 1 1 auto; }

.terms { display: grid; gap: 4px; margin: var(--s2) 0; font-size: var(--fs-xs); color: var(--muted); }
.terms li { list-style: none; padding-inline-start: 14px; position: relative; }
.terms li::before { content: '·'; position: absolute; inset-inline-start: 2px; color: var(--accent); font-weight: 700; }

@media (max-width: 420px) {
	.legend { grid-template-columns: 1fr; }
	.asset { grid-template-columns: 1fr auto; }
	.asset .bar { grid-column: 1 / -1; }
}

/* ---------- phones: tighter heads, room for the raised strike button ---------- */
@media (max-width: 719px) {
	.screen { gap: var(--s3); }
	.screen-head { gap: var(--s2); }
	.screen-head h1 { font-size: var(--fs-lg); }
	.main { padding-top: var(--s3); }
	.more__tile { min-height: 82px; }
}

@media (prefers-reduced-motion: reduce) {
	.dock__item,
	.dock__strike,
	.more__tile { transition: none; }
	.dock__item:active,
	.more__tile:active,
	.dock__item--strike:active .dock__strike { transform: none; }
}
`;
