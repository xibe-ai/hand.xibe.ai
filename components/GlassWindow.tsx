"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { applyTheme, emit, loadSchemes, on, savedScheme } from "@/lib/theme";

// hand's four looks, the numbers in src/config/settings.cpp (kLooks):
// opacity of the paper, blur behind it (px), sheen (the glow down from the
// top and the lit rim).
export const LOOKS = [
  { name: "solid", opacity: 1.0, blur: 0, sheen: 0.0 },
  { name: "glass", opacity: 0.8, blur: 30, sheen: 0.6 },
  { name: "frosted", opacity: 0.9, blur: 64, sheen: 0.35 },
  { name: "clear", opacity: 0.7, blur: 10, sheen: 0.4 },
] as const;

// A line of the session: [text, colour, bold]. Colours are ANSI slots 0-15,
// "ink" or "dim"; bold is bright, as hand draws it by default.
type C = number | "ink" | "dim";
type Seg = [string, C?, boolean?];
const prompt = (): Seg[] => [["~/p/hand", 4], [" main", 5], [" ❯ ", 2, true]];
const SESSION: Seg[][] = [
  [...prompt(), ["git log --oneline --graph --decorate -4"]],
  [["* ", 1], ["5caef70", 3], [" (", 3], ["HEAD -> ", 6, true], ["main", 2, true], [", ", 3], ["origin/main", 1, true], [")", 3], [" Tagline leads with what hand is"]],
  [["* ", 1], ["16333db", 3], [" Fastest at 11 of 12 vtebench workloads"]],
  [["* ", 1], ["608cc08", 3], [" Benchmarked against ten terminals"]],
  [["* ", 1], ["87aed83", 3], [" Floods never freeze the frame"]],
  [...prompt(), ["ls"]],
  [["CMakeLists.txt  "], ["docs", 4, true], ["  "], ["external", 4, true], ["  "], ["include", 4, true], ["  LICENSE  README.md  "], ["res", 4, true], ["  "], ["src", 4, true], ["  "], ["tools", 4, true]],
  [...prompt(), ["cmake --build build --target hand"]],
  [["[1/2] ", 2], ["Building CXX object src/app/fx/reader.cpp.o", "dim"]],
  [["[2/2] ", 2], ["Linking CXX executable "], ["hand", 2, true]],
  [...prompt(), ["./build/hand --version"]],
  [["hand 0.2.0"]],
  [...prompt()],
];
const PROMPT_ROW = SESSION.length - 1;
const PROMPT_COL = prompt().reduce((n, [t]) => n + [...t].length, 0);

const rgb = (h: string) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a), y = rgb(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

export function GlassWindow({ featured, count }: { featured: Scheme[]; count: number }) {
  const [list, setList] = useState<Scheme[]>(featured);
  const [idx, setIdx] = useState(0);
  const [look, setLook] = useState(1);
  const [cursor, setCursor] = useState({ row: PROMPT_ROW, col: PROMPT_COL });
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const loading = useRef<Promise<Scheme[]> | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  // The page takes on the scheme only once you've picked one yourself.
  const touched = useRef(false);

  const s = list[idx] ?? featured[0];
  const [name, , paper, ink, cur, sel, accent] = s;
  const ansi = s.slice(7) as string[];
  const L = LOOKS[look];
  const current = useRef(name);
  current.current = name;

  // The whole catalogue loads the first time it's wanted (190 KB, once).
  const all = useCallback(() => {
    if (!loading.current)
      loading.current = loadSchemes()
        .then((a) => {
          const at = a.findIndex((x) => x[0] === current.current);
          setList(a);
          setIdx(Math.max(0, at));
          return a;
        })
        .catch(() => featured);
    return loading.current;
  }, [featured]);

  const step = useCallback(
    (d: number) => {
      touched.current = true;
      void all();
      setIdx((i) => (i + d + list.length) % list.length);
    },
    [all, list.length],
  );
  const random = useCallback(async () => {
    touched.current = true;
    const a = await all();
    setIdx(Math.floor(Math.random() * a.length));
  }, [all]);

  // A scheme picked on an earlier visit comes back.
  useEffect(() => {
    const saved = savedScheme();
    if (!saved) return;
    touched.current = true;
    const at = featured.findIndex((x) => x[0] === saved[0]);
    if (at >= 0) setIdx(at);
    else { setList([saved, ...featured]); setIdx(0); }
  }, [featured]);

  useEffect(() => {
    if (touched.current) applyTheme(s);
    emit({ type: "scheme", scheme: s, index: idx, total: list.length === count ? count : 0 });
  }, [s, idx, list.length, count]);
  useEffect(() => { emit({ type: "look", look: L.name }); }, [L.name]);

  // `:colorscheme` and `:look` from the command line.
  useEffect(
    () =>
      on(async (e) => {
        if (e.type === "set-look") {
          const i = LOOKS.findIndex((l) => l.name === e.look);
          if (i >= 0) setLook(i);
        } else if (e.type === "set-scheme") {
          if (e.name === "random") return void random();
          const a = await all();
          if (e.name === "default") {
            touched.current = false;
            applyTheme(null);
            setIdx(Math.max(0, a.findIndex((x) => x[0] === featured[0][0])));
            return;
          }
          const i = a.findIndex((x) => x[0] === e.name);
          if (i >= 0) { touched.current = true; setIdx(i); }
        }
      }),
    [all, random, featured],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: number[] = [];
    for (let i = 0; i < list.length && out.length < 60; i++) if (!q || list[i][0].toLowerCase().includes(q)) out.push(i);
    return out;
  }, [list, query]);

  // Arrowing through the list previews each scheme, as hand's settings do.
  useEffect(() => {
    if (open && hi >= 0 && matches[hi] !== undefined) { touched.current = true; setIdx(matches[hi]); }
  }, [open, hi, matches]);

  const colour = (c: C | undefined, bold?: boolean) => {
    if (c === undefined || c === "ink") return `#${ink}`;
    if (c === "dim") return mix(ink, paper, 0.45);
    return `#${ansi[bold && c < 8 ? c + 8 : c]}`;
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (open) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); step(-1); }
  };

  // Click a cell and the cursor glides there, as hand's does.
  const onClick = (e: React.MouseEvent) => {
    const el = screen.current;
    if (!el) return;
    const probe = el.querySelector<HTMLSpanElement>("[data-probe]");
    const r = el.getBoundingClientRect();
    const cw = (probe?.getBoundingClientRect().width ?? 80) / 10;
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    const style = getComputedStyle(el);
    const col = Math.floor((e.clientX - r.left - parseFloat(style.paddingLeft)) / cw);
    const row = Math.floor((e.clientY - r.top - parseFloat(style.paddingTop)) / lh);
    if (row >= 0 && row < SESSION.length + 3 && col >= 0) setCursor({ row, col: Math.min(col, 200) });
    win.current?.focus({ preventScroll: true });
  };

  const vars = {
    "--paper": `rgba(${rgb(paper).join(",")},${L.opacity})`,
    "--ink": `#${ink}`,
    "--accent": `#${accent}`,
    "--cursor": `#${cur}`,
    "--sel": `#${sel}`,
    "--blur": `${L.blur}px`,
    "--sheen": L.sheen,
    "--tab": `rgba(${rgb(accent).join(",")},0.18)`,
    "--rule": mix(paper, ink, 0.14),
  } as React.CSSProperties;

  return (
    <div className="glass-demo">
      <div className="stage" aria-hidden="false">
        <div className="wallpaper" aria-hidden="true">
          <span className="w-sun" />
          <span className="w-hill w-hill-1" />
          <span className="w-hill w-hill-2" />
          <span className="w-orb" />
          <span className="w-word">hand</span>
        </div>
        <div
          ref={win}
          className="hwin"
          style={vars}
          tabIndex={0}
          onKeyDown={onKey}
          role="group"
          aria-label={`A hand window in the ${name} scheme, ${L.name} look. Use the arrow keys to try other schemes.`}
        >
          <div className="hwin-bar">
            <span className="hwin-tab is-on">1 hand</span>
            <span className="hwin-tab">2 vim</span>
            <span className="hwin-plus">+</span>
            <span className="hwin-ctl" aria-hidden="true">
              <i>–</i><i>□</i><i>×</i>
            </span>
          </div>
          <div ref={screen} className="hwin-screen" onClick={onClick}>
            <span data-probe aria-hidden="true" className="probe">0123456789</span>
            {SESSION.map((line, r) => (
              <div key={r} className="hwin-line">
                {line.map(([t, c, b], k) => (
                  <span key={k} style={{ color: colour(c, b), fontWeight: b ? 700 : 400 }}>{t}</span>
                ))}
                {line.length ? null : "\u00a0"}
              </div>
            ))}
            <div className="hwin-line hwin-palette" aria-label="the scheme's sixteen colours">
              {ansi.slice(0, 8).map((c, i) => <span key={i} style={{ background: `#${c}` }} />)}
            </div>
            <div className="hwin-line hwin-palette">
              {ansi.slice(8, 16).map((c, i) => <span key={i} style={{ background: `#${c}` }} />)}
            </div>
            <span className="hwin-trail" style={{ "--r": cursor.row, "--c": cursor.col } as React.CSSProperties} />
            <span className="hwin-cursor" style={{ "--r": cursor.row, "--c": cursor.col } as React.CSSProperties} />
          </div>
        </div>
      </div>

      <div className="controls">
        <div className="ctl-row">
          <span className="ctl-label">look</span>
          <div className="seg" role="radiogroup" aria-label="look">
            {LOOKS.map((l, i) => (
              <button key={l.name} role="radio" aria-checked={look === i} className={look === i ? "on" : ""} onClick={() => setLook(i)}>
                {l.name}
              </button>
            ))}
          </div>
          <span className="ctl-note">
            opacity {Math.round(L.opacity * 100)}% · blur {L.blur} px · sheen {Math.round(L.sheen * 100)}%
          </span>
        </div>
        <div className="ctl-row">
          <span className="ctl-label">scheme</span>
          <div className="picker">
            <button className="arrow" onClick={() => step(-1)} aria-label="previous scheme">‹</button>
            <button
              className="scheme-name"
              onClick={() => { void all(); setOpen((o) => !o); setQuery(""); setHi(-1); }}
              aria-expanded={open}
              aria-haspopup="listbox"
            >
              <span className="dots" aria-hidden="true">
                {[1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ background: `#${ansi[i]}` }} />)}
              </span>
              {name}
            </button>
            <button className="arrow" onClick={() => step(1)} aria-label="next scheme">›</button>
            <button className="ghost" onClick={random}>shuffle</button>
            {open && (
              <div className="menu" role="listbox">
                <input
                  autoFocus
                  placeholder={`type to filter ${count} schemes…`}
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setHi(0); }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)); }
                    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                    else if (e.key === "Enter" || e.key === "Escape") { setOpen(false); win.current?.focus({ preventScroll: true }); }
                  }}
                />
                <ul>
                  {matches.map((i, k) => (
                    <li
                      key={list[i][0]}
                      role="option"
                      aria-selected={k === hi}
                      className={k === hi ? "on" : ""}
                      onMouseEnter={() => setHi(k)}
                      onClick={() => setOpen(false)}
                      ref={k === hi ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                    >
                      <span className="dots" aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6].map((j) => <i key={j} style={{ background: `#${list[i][7 + j]}` }} />)}
                      </span>
                      {list[i][0]}
                    </li>
                  ))}
                  {!matches.length && <li className="none">no scheme matches</li>}
                </ul>
              </div>
            )}
          </div>
          <span className="ctl-note">
            {list.length === count ? `${idx + 1} / ${count}` : `${count} schemes`} · click the window, then ← →
          </span>
        </div>
      </div>
    </div>
  );
}
