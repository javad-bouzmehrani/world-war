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

.ref-detected {
	display: flex;
	align-items: center;
	gap: var(--s2);
	padding: 8px var(--s3);
	border-radius: var(--r-sm);
	background: var(--ok-soft);
	border: 1px solid rgba(61, 220, 151, 0.3);
	color: var(--ok);
	font-size: var(--fs-xs);
	font-weight: 600;
}

.frontline { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); }
.frontline__cell {
	padding: var(--s3);
	border: 1px solid var(--border);
	border-radius: var(--r-sm);
	background: rgba(255, 255, 255, 0.02);
}
.frontline__value { font-family: var(--font-data); font-size: var(--fs-lg); font-weight: 700; }
.frontline__label { font-size: 11px; color: var(--faint); }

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

.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); margin-top: var(--s4); }
.stat { padding: var(--s3); border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(255, 255, 255, 0.02); }
.stat__label { font-size: 11px; color: var(--faint); }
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
.globe__canvas { display: block; width: 100%; height: 320px; touch-action: none; cursor: grab; }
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
.globe__legend {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
	padding: 0 var(--s3);
	margin-top: -4px;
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
@media (min-width: 900px) { .globe__canvas { height: 440px; } }

/* ---------- map ---------- */

.map-tools { display: grid; gap: var(--s2); }
.map-groups { display: grid; gap: var(--s4); }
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
.item__name { font-size: var(--fs-md); font-weight: 700; }
.item__en { font-size: var(--fs-xs); color: var(--faint); font-family: var(--font-data); }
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
`;
