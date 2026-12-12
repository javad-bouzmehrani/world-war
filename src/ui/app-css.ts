/**
 * Styles for the one page the game has: the globe, the sign-in gate and the
 * country sheet. Everything sits on top of base-css.ts, which holds the tokens.
 */

export const APP_CSS = String.raw`
.app { position: fixed; inset: 0; overflow: hidden; background: radial-gradient(120% 90% at 50% 0%, #0d1a2f 0%, #070d18 55%, #04070d 100%); }

/* ── Gate ─────────────────────────────────────────────── */
.gate { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; overflow: auto; }
.gate__card { width: min(420px, 100%); padding: 26px 22px; border-radius: 26px;
  background: linear-gradient(180deg, rgba(23,36,58,.92), rgba(11,18,30,.96));
  border: 1px solid rgba(120,170,255,.14);
  box-shadow: 0 30px 80px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05); }
.gate__brand { display: flex; gap: 14px; align-items: center; margin-bottom: 20px; }
.gate__mark { width: 46px; height: 46px; flex: 0 0 46px; display: grid; place-items: center; border-radius: 15px;
  font-size: 24px; color: #8fd0ff; background: radial-gradient(circle at 30% 25%, #1d4a78, #0c1727);
  box-shadow: inset 0 0 18px rgba(80,180,255,.35); }
.gate__title { margin: 0; font-size: 21px; font-weight: 800; letter-spacing: -.2px; }
.gate__sub { margin: 4px 0 0; font-size: 12.5px; color: var(--muted, #8ea3c0); }
.tabs { display: flex; gap: 6px; padding: 5px; margin-bottom: 18px; border-radius: 14px; background: rgba(255,255,255,.04); }
.tab { flex: 1; padding: 9px; border: 0; border-radius: 10px; background: transparent; color: #9db0cc;
  font: inherit; font-size: 13.5px; cursor: pointer; transition: background .16s, color .16s; }
.tab.is-on { background: rgba(90,160,255,.18); color: #dcecff; box-shadow: inset 0 0 0 1px rgba(110,180,255,.22); }
.form { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field__label { font-size: 12px; color: #93a7c4; }
.input { width: 100%; padding: 12px 14px; border-radius: 13px; border: 1px solid rgba(130,170,225,.16);
  background: rgba(6,12,22,.72); color: #e8f1ff; font: inherit; font-size: 14px; outline: none; }
.input:focus { border-color: rgba(110,180,255,.55); box-shadow: 0 0 0 3px rgba(70,140,255,.14); }
.btn { padding: 13px 16px; border: 0; border-radius: 14px; font: inherit; font-size: 14.5px; font-weight: 700;
  cursor: pointer; transition: transform .12s, filter .16s; }
.btn:active { transform: scale(.985); }
.btn--primary { color: #05101d; background: linear-gradient(180deg, #9fdcff, #57b6f5);
  box-shadow: 0 10px 24px rgba(60,150,235,.32); }
.btn[disabled] { filter: grayscale(.5) brightness(.8); cursor: default; }
.btn--ghost { color: #cfe2fa; background: rgba(255,255,255,.06); border: 1px solid rgba(130,175,235,.22); text-align: center; text-decoration: none; }
.btn--block { display: block; width: 100%; margin-top: 10px; }
.alert { margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; font-size: 12.5px;
  color: #ffd9d9; background: rgba(200,60,60,.16); border: 1px solid rgba(255,110,110,.24); }

/* ── Globe ────────────────────────────────────────────── */
.world { position: absolute; inset: 0; }
.globe { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: grab; display: block; }
.globe.is-dragging { cursor: grabbing; }

.hud { position: absolute; z-index: 3; display: flex; align-items: center; gap: 10px; pointer-events: none; }
.hud > * { pointer-events: auto; }
.hud--top { top: 0; left: 0; right: 0; justify-content: space-between; gap: 12px;
  padding: max(12px, env(safe-area-inset-top)) 14px 12px;
  background: linear-gradient(180deg, rgba(4,8,15,.85), rgba(4,8,15,0)); }
.hud__brand { display: flex; align-items: center; gap: 9px; }
.hud__mark { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 10px; font-size: 16px;
  color: #8fd0ff; background: radial-gradient(circle at 30% 25%, #1d4a78, #0b1524); }
.hud__name { font-size: 14px; font-weight: 800; letter-spacing: -.2px; }
.hud__stats { display: flex; gap: 14px; font-size: 11.5px; color: #9fb3ce; }
.hud__stats b { color: #e9f3ff; font-variant-numeric: tabular-nums; }
.hud__me { display: flex; align-items: center; gap: 8px; }
.hud__player { font-size: 12px; color: #c6d8ee; max-width: 34vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hud--side { right: 12px; top: 50%; transform: translateY(-50%); flex-direction: column; }
.icon-btn { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 13px; cursor: pointer;
  color: #cfe4ff; font-size: 18px; font-family: inherit;
  background: rgba(15,26,44,.78); border: 1px solid rgba(120,170,255,.16);
  box-shadow: 0 8px 22px rgba(0,0,0,.35); backdrop-filter: blur(8px); }
.icon-btn:active { transform: scale(.95); }
.hint { position: absolute; z-index: 2; bottom: max(14px, env(safe-area-inset-bottom)); left: 0; right: 0;
  margin: 0; text-align: center; font-size: 11.5px; color: #6f83a0; pointer-events: none;
  transition: opacity .4s; }
.hint.is-off { opacity: 0; }

/* ── Country sheet ────────────────────────────────────── */
.sheet { position: absolute; z-index: 4; left: 10px; right: 10px; bottom: 10px;
  max-height: 62vh; overflow-y: auto; overflow-x: hidden; padding: 18px 18px max(16px, env(safe-area-inset-bottom));
  border-radius: 24px; background: linear-gradient(180deg, rgba(20,32,52,.96), rgba(9,15,26,.98));
  border: 1px solid rgba(120,170,255,.16); box-shadow: 0 -18px 60px rgba(0,0,0,.5);
  animation: sheet-up .22s ease-out; }
@keyframes sheet-up { from { transform: translateY(18px); opacity: 0; } to { transform: none; opacity: 1; } }
.sheet__close { position: absolute; top: 10px; left: 12px; width: 30px; height: 30px; border-radius: 10px;
  border: 0; background: rgba(255,255,255,.06); color: #b9cbe4; font-size: 18px; cursor: pointer; }
.sheet__head { display: flex; gap: 13px; align-items: center; }
.sheet__flag { font-size: 34px; line-height: 1; }
.sheet__title { margin: 0; font-size: 19px; font-weight: 800; }
.sheet__sub { margin: 3px 0 0; font-size: 12px; color: #8ea3c0; direction: ltr; text-align: right; }
.sheet__stats { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 12px; }
.stat { padding: 8px 11px; border-radius: 12px; background: rgba(255,255,255,.045);
  border: 1px solid rgba(130,175,235,.1); min-width: 0; flex: 1 1 104px; }
.stat__k { display: block; font-size: 10.5px; color: #7f94b0; margin-bottom: 3px; overflow-wrap: anywhere; }
.stat__v { display: block; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere; line-height: 1.35; }
.sheet__provinces { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.sheet__label { flex: 1 1 100%; margin: 0 0 2px; font-size: 11px; color: #7f94b0; }
.sheet__label b { color: #cfe2fa; font-variant-numeric: tabular-nums; }
.province { font-size: 11.5px; padding: 5px 9px; border-radius: 9px; color: #b9cde6;
  background: rgba(90,150,235,.1); border: 1px solid rgba(110,170,245,.14);
  max-width: 100%; overflow-wrap: anywhere; }

/* ── Toast ────────────────────────────────────────────── */
.toast { position: absolute; z-index: 9; left: 50%; bottom: 26px; transform: translateX(-50%);
  max-width: 84vw; padding: 11px 16px; border-radius: 14px; font-size: 13px;
  color: #eaf3ff; background: rgba(18,30,48,.96); border: 1px solid rgba(120,170,255,.2);
  box-shadow: 0 14px 40px rgba(0,0,0,.5); }

@media (min-width: 720px) {
  .sheet { left: auto; right: 16px; bottom: 16px; width: 380px; max-height: 70vh; }
  .hint { bottom: 18px; }
  .hud--side { right: auto; left: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .sheet { animation: none; }
}
`;
