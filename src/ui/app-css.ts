/**
 * Styles for the one page the game has: the globe and the sign-in gate.
 * Everything sits on top of base-css.ts, which holds the tokens.
 */

export const APP_CSS = String.raw`
.app { position: fixed; inset: 0; height: 100dvh; overflow: hidden; background: radial-gradient(120% 90% at 50% 0%, #0d1a2f 0%, #070d18 55%, #04070d 100%); }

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
.hud__me { display: flex; align-items: center; gap: 8px; }
.icon-btn { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 13px; cursor: pointer;
  color: #cfe4ff; font-size: 18px; font-family: inherit;
  background: rgba(15,26,44,.78); border: 1px solid rgba(120,170,255,.16);
  box-shadow: 0 8px 22px rgba(0,0,0,.35); backdrop-filter: blur(8px); }
.icon-btn:active { transform: scale(.95); }

/* ── Action rings ─────────────────────────────────────── */
/* Four circles that belong to the tapped part: they hang on the point of the
   globe the finger left, so they turn with the ball instead of with the page. */
.actions { position: absolute; z-index: 2; left: 0; top: 0; width: 0; height: 0; pointer-events: none; }
.actions[hidden] { display: none; }
.action { position: absolute; left: 0; top: 0; width: var(--action-size, 54px); height: var(--action-size, 54px);
  margin-left: calc(var(--action-size, 54px) / -2); margin-top: calc(var(--action-size, 54px) / -2);
  display: grid; place-items: center; padding: 0 3px; border-radius: 50%; border: 1px solid rgba(150,200,255,.26);
  color: #eaf5ff; font: inherit; font-size: 11.5px; font-weight: 700; letter-spacing: -.2px; line-height: 1.1;
  text-align: center; cursor: pointer; pointer-events: auto;
  background: radial-gradient(circle at 32% 26%, rgba(72,134,206,.5), rgba(9,16,28,.88));
  box-shadow: 0 10px 26px rgba(0,0,0,.46), inset 0 1px 0 rgba(255,255,255,.12);
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  -webkit-tap-highlight-color: transparent;
  transition: box-shadow .16s, border-color .16s, opacity .16s;
  animation: action-in .18s ease-out backwards; }
.action:hover { border-color: rgba(180,225,255,.58); }
.action:active { box-shadow: 0 6px 18px rgba(0,0,0,.5), inset 0 2px 6px rgba(0,0,0,.45); }
.action:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.action--primary { border-color: rgba(150,222,255,.62);
  box-shadow: 0 10px 28px rgba(38,122,206,.42), inset 0 1px 0 rgba(255,255,255,.16); }
.action.is-soon { opacity: .56; }
.action:disabled { opacity: .42; cursor: default; border-color: rgba(120,160,210,.16); }
@keyframes action-in { from { opacity: 0; } }

/* ── Toast ────────────────────────────────────────────── */
.toast { position: absolute; z-index: 9; left: 50%; bottom: 26px; transform: translateX(-50%);
  max-width: 84vw; padding: 11px 16px; border-radius: 14px; font-size: 13px;
  color: #eaf3ff; background: rgba(18,30,48,.96); border: 1px solid rgba(120,170,255,.2);
  box-shadow: 0 14px 40px rgba(0,0,0,.5); }

/* ── Phone: the ball fills the screen, turned sideways ── */
html, body { height: 100%; overscroll-behavior: none; }
.globe { -webkit-tap-highlight-color: transparent; }

@media (pointer: coarse) {
  .app { height: 100dvh; }
  .hud--top { padding: max(8px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 8px max(12px, env(safe-area-inset-left)); }
  .toast { bottom: max(16px, env(safe-area-inset-bottom)); }
}

@media (max-width: 940px) and (orientation: landscape) {
  .hud--top { padding-top: max(6px, env(safe-area-inset-top)); padding-bottom: 6px; }
  .hud__mark { width: 26px; height: 26px; font-size: 14px; border-radius: 9px; }
  .icon-btn { width: 36px; height: 36px; font-size: 16px; border-radius: 11px; }
}

/* A phone held upright shows the ball anyway, with one quiet line asking for the turn. */
@media (orientation: portrait) and (pointer: coarse) {
  .world::after { content: "گوشی را افقی بگیرید"; position: absolute; z-index: 4; left: 50%;
    bottom: max(20px, env(safe-area-inset-bottom)); transform: translateX(-50%);
    padding: 9px 16px; border-radius: 999px; font-size: 12.5px; color: #dbeaff;
    background: rgba(10,18,30,.8); border: 1px solid rgba(120,170,255,.2); pointer-events: none; }
}
`;
