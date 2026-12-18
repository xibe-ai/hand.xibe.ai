// The site is a hand window, so it wears a hand colour scheme: paper, ink,
// cursor, selection and the sixteen ANSI colours become CSS variables, and
// the desktop behind the window is tinted from them. The look (solid, glass,
// frosted, clear) sets the window's opacity, blur and sheen with hand's own
// numbers. Both are remembered; BOOT puts them back before first paint.

import type { Scheme } from "./site";

export const DEFAULT_SCHEME = "Aztec Sunset"; // hand's default (src/config/settings.cpp)

// hand's four looks: src/config/settings.cpp, kLooks (opacity, blur px, sheen)
export const LOOKS = [
  { name: "solid", opacity: 1.0, blur: 0, sheen: 0.0 },
  { name: "glass", opacity: 0.8, blur: 30, sheen: 0.6 },
  { name: "frosted", opacity: 0.9, blur: 64, sheen: 0.35 },
  { name: "clear", opacity: 0.7, blur: 10, sheen: 0.4 },
] as const;
export type LookName = (typeof LOOKS)[number]["name"];
export const DEFAULT_LOOK: LookName = "glass";

const KEY = "hand.session";

const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => {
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

export function schemeVars(s: Scheme): Record<string, string> {
  const [, light, paper, ink, cursor, sel, accent] = s;
  const a = s.slice(7) as string[];
  const v: Record<string, string> = {
    "--paper": `#${paper}`,
    "--paper-rgb": rgb(paper).join(", "),
    "--ink": `#${ink}`,
    // secondary text: ink pulled toward the paper, but never so far it's hard
    // to read on glass (a terminal's "dim" is still meant to be read)
    "--dim": `#${mix(ink, paper, 0.26)}`,
    "--faint": `#${mix(ink, paper, 0.45)}`,
    "--rule": `#${mix(paper, ink, 0.14)}`,
    "--raise": `#${mix(paper, ink, 0.07)}`,
    "--cur": `#${cursor}`,
    "--sel": `#${sel}`,
    "--accent": `#${accent}`,
    "--on-accent": `#${lum(accent) > 0.35 ? mix(paper, "000000", 0.3) : "ffffff"}`,
    "--light": light ? "1" : "0",
    // the desktop: the scheme's colours, deep, behind the glass
    "--desk": `#${light ? mix(paper, "1a1d24", 0.72) : mix(paper, "05060a", 0.55)}`,
    "--w1": `#${mix(a[4], "000000", 0.25)}`,
    "--w2": `#${mix(a[5], "000000", 0.25)}`,
    "--w3": `#${mix(a[6], "000000", 0.3)}`,
    "--w4": `#${mix(accent, "000000", 0.2)}`,
  };
  a.forEach((c, i) => (v[`--c${i}`] = `#${c}`));
  return v;
}

export function lookVars(name: string): Record<string, string> {
  const L = LOOKS.find((l) => l.name === name) ?? LOOKS[1];
  return { "--alpha": String(L.opacity), "--blur": `${L.blur}px`, "--sheen": String(L.sheen) };
}

export const cssVars = (v: Record<string, string>) => Object.entries(v).map(([k, x]) => `${k}:${x}`).join(";");

// ---- the live session state, shared by the bar, the picker and the shell ---
type State = { scheme: Scheme | null; look: LookName };
const state: State = { scheme: null, look: DEFAULT_LOOK };
const subs = new Set<(s: State) => void>();

function put(vars: Record<string, string>) {
  const r = document.documentElement;
  for (const [k, x] of Object.entries(vars)) r.style.setProperty(k, x);
}
function save() {
  try {
    const vars = { ...(state.scheme ? schemeVars(state.scheme) : {}), ...lookVars(state.look) };
    localStorage.setItem(KEY, JSON.stringify({ scheme: state.scheme, look: state.look, vars }));
  } catch {}
}

export function setScheme(s: Scheme, persist = true) {
  state.scheme = s;
  put(schemeVars(s));
  if (persist) save();
  subs.forEach((f) => f(state));
}
export function setLook(name: LookName) {
  state.look = name;
  put(lookVars(name));
  save();
  subs.forEach((f) => f(state));
}
export function resetSession(def: Scheme) {
  try { localStorage.removeItem(KEY); } catch {}
  setScheme(def, false);
  state.look = DEFAULT_LOOK;
  put(lookVars(DEFAULT_LOOK));
  subs.forEach((f) => f(state));
}
export function subscribe(f: (s: State) => void) {
  subs.add(f);
  f(state);
  return () => void subs.delete(f);
}
/** What the last visit picked (BOOT already painted it). */
export function restore(def: Scheme) {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || "null");
    state.scheme = j?.scheme ?? def;
    state.look = LOOKS.some((l) => l.name === j?.look) ? j.look : DEFAULT_LOOK;
    // BOOT painted what was saved; repaint with today's mapping and re-save
    if (j?.scheme) { put({ ...schemeVars(state.scheme!), ...lookVars(state.look) }); save(); }
  } catch {
    state.scheme = def;
  }
  subs.forEach((f) => f(state));
}

/** Inline in <head>: the saved scheme and look, on before first paint; and
 * the window's size (maximized unless the visitor restored it). */
export const BOOT = `try{var j=JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})||"null");if(j&&j.vars){var r=document.documentElement;for(var k in j.vars)r.style.setProperty(k,j.vars[k])}if(localStorage.getItem("hand.win")==="restored")document.documentElement.classList.remove("win-max")}catch(e){}`;

// The whole catalogue (190 KB), fetched once for whoever asks first.
let catalogue: Promise<Scheme[]> | null = null;
export const loadSchemes = () =>
  (catalogue ??= fetch("/schemes.json").then((r) => r.json() as Promise<Scheme[]>).catch((e) => { catalogue = null; throw e; }));

export function findScheme(all: Scheme[], q: string): Scheme | undefined {
  const s = q.trim().toLowerCase();
  if (!s) return undefined;
  return all.find((x) => x[0].toLowerCase() === s) ?? all.find((x) => x[0].toLowerCase().startsWith(s)) ?? all.find((x) => x[0].toLowerCase().includes(s));
}
