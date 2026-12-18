// hand's "motion → effect" setting, ported from mayag's cursor_fx.hpp
// (external/mayag/include/mayag/widget/terminal/cursor_fx.hpp): the same
// particles, lives, speeds and gravity, drawn on a canvas over the page. A
// little show at the cursor as you type; fireworks go off on Enter.

export const EFFECTS = ["none", "ripple", "sonicboom", "wireframe", "pixiedust", "railgun", "torpedo", "fireworks"] as const;
export type Effect = (typeof EFFECTS)[number];
export const DEFAULT_EFFECT: Effect = "pixiedust";

type P = { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; w: number; h: number; kind: number; rgb: string };

const KEY = "hand.fx";
let effect: Effect = DEFAULT_EFFECT;
const subs = new Set<(e: Effect) => void>();
const ps: P[] = [];
let seed = 0x2545f491;
let wake: (() => void) | null = null;

const rnd = (lo: number, hi: number) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return lo + ((hi - lo) * (seed >>> 8)) / (1 << 24);
};

// the scheme's colours, read from the page (the scheme can change any time)
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#ffffff";
const SLOTS = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14];
const pick = () => css(`--c${SLOTS[Math.floor(rnd(0, 11.999))]}`);

function push(p: Partial<P>) {
  if (ps.length >= 500) ps.shift();
  ps.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, size: 2, w: 0, h: 0, kind: 0, rgb: "#fff", ...p });
}

export function getEffect() { return effect; }
export function setEffect(e: Effect) {
  effect = e;
  try { localStorage.setItem(KEY, e); } catch {}
  subs.forEach((f) => f(e));
}
export function restoreEffect() {
  try {
    const e = localStorage.getItem(KEY) as Effect | null;
    if (e && EFFECTS.includes(e)) effect = e;
  } catch {}
  if (matchMedia("(prefers-reduced-motion: reduce)").matches && !localStorage.getItem(KEY)) effect = "none";
  subs.forEach((f) => f(effect));
}
export function onEffect(f: (e: Effect) => void) { subs.add(f); f(effect); return () => void subs.delete(f); }

/** The cursor moved after typing: the show at (cx, cy), viewport px. */
export function emit(cx: number, cy: number, cw: number, ch: number, enter = false, fx: Effect = effect) {
  const cur = css("--cur");
  switch (fx) {
    case "none": return;
    case "ripple": push({ x: cx, y: cy, life: 0.45, max: 0.45, size: ch * 1.5, kind: 1, rgb: cur }); break;
    case "sonicboom": push({ x: cx, y: cy, life: 0.38, max: 0.38, size: ch * 2, kind: 2, rgb: cur }); break;
    case "wireframe": push({ x: cx, y: cy, life: 0.35, max: 0.35, w: cw, h: ch, kind: 3, rgb: cur }); break;
    case "pixiedust":
      for (let i = 0; i < 9; i++) {
        const life = rnd(0.45, 0.9);
        push({ x: cx + rnd(-cw * 0.5, cw * 0.5), y: cy + rnd(-ch * 0.4, ch * 0.4), vx: rnd(-45, 45), vy: rnd(-110, -25), g: 170, life, max: life, size: rnd(1.8, 3.6), rgb: pick() });
      }
      break;
    case "railgun":
      for (let i = 0; i < 14; i++) {
        const sp = rnd(180, 520), side = rnd(-70, 70), life = rnd(0.18, 0.42);
        push({ x: cx, y: cy, vx: -sp, vy: side, life, max: life, size: rnd(1.5, 2.6), rgb: cur }); // out the back
      }
      break;
    case "torpedo":
      for (let i = 0; i < 5; i++) push({ x: cx, y: cy, vx: rnd(-30, 30), vy: rnd(-30, 30), life: 0.3, max: 0.3, size: rnd(2, 4), rgb: cur });
      break;
    case "fireworks":
      if (!enter) { push({ x: cx, y: cy, vx: rnd(-20, 20), vy: rnd(-60, -20), g: 120, life: 0.35, max: 0.35, size: 2, rgb: pick() }); break; }
      for (let b = 0; b < 3; b++) {
        const bx = cx + rnd(0, cw * 14), by = cy - rnd(ch, ch * 4), c = pick();
        for (let i = 0; i < 22; i++) {
          const a = (6.2831853 * i) / 22 + rnd(-0.1, 0.1), sp = rnd(90, 210), life = rnd(0.6, 1.05);
          push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 210, life, max: life, size: rnd(1.8, 3), rgb: c });
        }
      }
      break;
  }
  wake?.();
}

/** A burst wherever, for the fun of it (the Konami code, `exit`...). */
export function celebrate(x: number, y: number, cw: number, ch: number) {
  emit(x - cw * 7, y, cw, ch, true, "fireworks");
}

export function step(dt: number) {
  for (const p of ps) {
    p.vy += p.g * dt;
    p.vx *= Math.exp(-dt * 1.5);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  for (let i = ps.length - 1; i >= 0; i--) if (ps[i].life <= 0) ps.splice(i, 1);
  return ps.length > 0;
}

export function draw(g: CanvasRenderingContext2D) {
  for (const p of ps) {
    const a = Math.max(0, Math.min(1, p.life / p.max));
    const e = 1 - a;
    const out3 = 1 - (1 - e) ** 3;
    g.globalAlpha = a;
    if (p.kind === 1) {
      const r = Math.max(p.size * out3, 1);
      g.globalAlpha = 0.9 * a;
      g.strokeStyle = p.rgb; g.lineWidth = 1.5;
      g.beginPath(); g.arc(p.x, p.y, r, 0, 6.2832); g.stroke();
    } else if (p.kind === 2) {
      const r = Math.max(p.size * out3, 1);
      g.globalAlpha = 0.32 * a;
      g.fillStyle = p.rgb;
      g.beginPath(); g.arc(p.x, p.y, r, 0, 6.2832); g.fill();
    } else if (p.kind === 3) {
      const k = 1 + 1.7 * out3, w = p.w * k, h = p.h * k;
      g.strokeStyle = p.rgb; g.lineWidth = 1.2;
      g.strokeRect(p.x - w / 2, p.y - h / 2, w, h);
    } else {
      const d = Math.max(p.size * (0.35 + 0.65 * a), 0.8);
      g.fillStyle = p.rgb;
      g.beginPath(); g.arc(p.x, p.y, d / 2, 0, 6.2832); g.fill();
    }
  }
  g.globalAlpha = 1;
}

export function onWake(f: (() => void) | null) { wake = f; }
