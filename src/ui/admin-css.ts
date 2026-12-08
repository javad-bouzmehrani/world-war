/** Styles reserved for the admin panel at /admin. */
export const ADMIN_CSS = String.raw`
.main--admin { max-width: 1080px; padding-bottom: var(--s7); }

.login-wrap {
	display: grid;
	place-items: center;
	min-height: calc(100dvh - var(--top-h) - var(--s7));
	padding-block: var(--s5);
}

.login-card { width: min(440px, 100%); display: grid; gap: var(--s4); }
.login-card h1 { font-size: var(--fs-xl); }

.secret { position: relative; }
.secret .input { padding-inline-end: 56px; }
.secret .icon-btn { position: absolute; inset-inline-end: 4px; top: 4px; }

.admin-head { display: grid; gap: var(--s4); margin-bottom: var(--s5); }
.admin-head h1 { font-size: clamp(26px, 6vw, 36px); letter-spacing: -0.02em; }
.admin-head p { color: var(--muted); font-size: var(--fs-sm); max-width: 60ch; }

.stats-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }
@media (min-width: 760px) { .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .admin-head { grid-template-columns: 1fr auto; align-items: end; } }

.stat-card { padding: var(--s4); }
.stat-card__label { font-size: var(--fs-xs); color: var(--muted); }
.stat-card__value { font-family: var(--font-data); font-size: var(--fs-xl); font-weight: 700; margin-top: var(--s1); }
.stat-card__hint { font-size: var(--fs-xs); color: var(--faint); }

.admin-view { display: grid; gap: var(--s4); }

.form-grid { display: grid; gap: var(--s3); }
@media (min-width: 720px) { .form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .form-grid .span-2 { grid-column: span 2; } }

.code-row { display: grid; gap: var(--s2); padding: var(--s3) 0; border-bottom: 1px solid var(--border); }
.code-row:last-child { border-bottom: 0; padding-bottom: 0; }
.code-row__top { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); flex-wrap: wrap; }
.code-row__id { display: flex; align-items: center; gap: var(--s3); min-width: 0; }
.code-row__meta { font-size: var(--fs-xs); color: var(--faint); display: flex; gap: var(--s3); flex-wrap: wrap; }

.code-value { font-family: var(--font-data); font-size: clamp(15px, 4.2vw, 18px); font-weight: 700; letter-spacing: 0.12em; }

.result-box {
	display: grid;
	gap: var(--s3);
	padding: var(--s4);
	scroll-margin-top: calc(var(--top-h) + var(--s4));
	border: 1px solid rgba(61, 220, 151, 0.4);
	border-radius: var(--r-lg);
	background: var(--ok-soft);
	animation: fade-in 180ms ease-out both;
}
.result-box__code { font-family: var(--font-data); font-size: clamp(24px, 7vw, 34px); font-weight: 800; letter-spacing: 0.2em; }
.result-box__link {
	font-family: var(--font-data);
	font-size: var(--fs-xs);
	color: var(--text);
	background: rgba(0, 0, 0, 0.28);
	border: 1px solid var(--border);
	border-radius: var(--r-sm);
	padding: 10px var(--s3);
	overflow-wrap: anywhere;
	word-break: break-all;
	unicode-bidi: plaintext;
	direction: ltr;
	text-align: left;
	max-width: 100%;
}

.filter-row { display: flex; gap: 6px; flex-wrap: wrap; }
`;
