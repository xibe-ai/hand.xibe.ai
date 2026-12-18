// The page wears whichever scheme you pick: its accents, the colour field
// behind the glass and (for dark schemes) the paper. Saved in localStorage;
// THEME_BOOT re-applies it before first paint so nothing flashes.

import type { Scheme } from "./site";

export const THEME_KEY = "hand.scheme";

// The whole catalogue (190 KB), fetched once for whoever asks first.
let catalogue: Promise<Scheme[]> | null = null;
export const loadSchemes = () =>
  (catalogue ??= fetch("/schemes.json").then((r) => r.json() as Promise<Scheme[]>).catch((e) => { catalogue = null; throw e; }));

const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a), y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Lighten towards white until it reads on the dark page. */
const lift = (h: string, min: number) => {
  let c = h;
  for (let i = 0; i < 12 && lum(c) < min; i++) c = mix(c, "ffffff", 0.18);
  return c;
};
/** The most colourful of a few candidates, so greys never become the accent. */
const vivid = (cs: string[]) => {
  const sat = (h: string) => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };
  return cs.reduce((a, b) => (sat(b) > sat(a) + 24 ? b : a));
};

export function themeVars(s: Scheme): Record<string, string> {
  const light = s[1] === 1;
  const paper = s[2];
  const a = s.slice(7) as string[];
  const hi = lift(vivid([a[14], a[6], a[12], a[10], s[6]]), 0.42);
  const lo = lift(vivid([a[12], a[4], a[13], a[5]]), 0.22);
  const [r, g, b] = rgb(hi);
  const vars: Record<string, string> = {
    "--teal": `#${hi}`,
    "--hi": `#${mix(hi, "ffffff", 0.15)}`,
    "--blue": `#${lo}`,
    "--teal-rgb": `${r}, ${g}, ${b}`,
    "--on-accent": `#${mix(hi, "000000", 0.86)}`,
    "--b1": `#${mix(a[6], "000000", 0.35)}`,
    "--b2": `#${mix(a[4], "000000", 0.3)}`,
    "--b3": `#${mix(a[5], "000000", 0.3)}`,
    "--b4": `#${mix(a[3], "000000", 0.3)}`,
  };
  if (!light) vars["--bg"] = `#${mix(paper, "06080c", 0.55)}`;
  return vars;
}

export function applyTheme(s: Scheme | null) {
  const root = document.documentElement;
  const old = root.dataset.themed?.split(",") ?? [];
  for (const k of old) root.style.removeProperty(k);
  if (!s) {
    delete root.dataset.themed;
    try { localStorage.removeItem(THEME_KEY); } catch {}
    return;
  }
  const vars = themeVars(s);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.dataset.themed = Object.keys(vars).join(",");
  try { localStorage.setItem(THEME_KEY, JSON.stringify({ s, vars })); } catch {}
}

export function savedScheme(): Scheme | null {
  try {
    const j = JSON.parse(localStorage.getItem(THEME_KEY) || "null");
    return j?.s ?? null;
  } catch {
    return null;
  }
}

/** Inline in <head>: put the saved scheme's colours on before first paint. */
export const THEME_BOOT = `try{var j=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_KEY)})||"null");if(j&&j.vars){var r=document.documentElement,k=Object.keys(j.vars);k.forEach(function(n){r.style.setProperty(n,j.vars[n])});r.dataset.themed=k.join(",")}}catch(e){}`;

// The page's own bus: the window, the command line and the modeline talk here.
// State events ("scheme", "look") are replayed to whoever subscribes late.
export type HandEvent =
  | { type: "scheme"; scheme: Scheme; index: number; total: number }
  | { type: "set-scheme"; name: string }
  | { type: "set-look"; look: string }
  | { type: "look"; look: string };

const last = new Map<string, HandEvent>();
export const emit = (e: HandEvent) => {
  if (e.type === "scheme" || e.type === "look") last.set(e.type, e);
  window.dispatchEvent(new CustomEvent("hand", { detail: e }));
};
export const on = (f: (e: HandEvent) => void) => {
  const h = (ev: Event) => f((ev as CustomEvent<HandEvent>).detail);
  window.addEventListener("hand", h);
  for (const e of last.values()) f(e);
  return () => window.removeEventListener("hand", h);
};
