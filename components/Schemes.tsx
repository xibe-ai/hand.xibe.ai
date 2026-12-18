"use client";

// `hand +list-schemes | fzf --preview …`: every scheme hand ships, filtered as
// you type, previewed on the right in a little hand window. Enter (or a
// click) puts the whole session in it. The look row sets the big window's
// opacity, blur and sheen with hand's own numbers.

import { useEffect, useMemo, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { LOOKS, loadSchemes, mix, resetSession, setLook, setScheme, subscribe, type LookName } from "@/lib/theme";

type C = number | "ink" | "dim";
type Seg = [string, C?, boolean?];
const ps = (): Seg[] => [["~/p/hand", 4], [" main", 5], [" ❯ ", 2, true]];
const SAMPLE: Seg[][] = [
  [...ps(), ["git log --oneline -3"]],
  [["5caef70", 3], [" ("], ["HEAD -> ", 6, true], ["main", 2, true], [")"], [" Tagline leads with what hand is"]],
  [["16333db", 3], [" Fastest at 11 of 12 vtebench workloads"]],
  [["87aed83", 3], [" Floods never freeze the frame"]],
  [...ps(), ["ls"]],
  [["docs", 4, true], ["  include", 4, true], ["  README.md  "], ["src", 4, true], ["  tools", 4, true]],
  [...ps(), ["make test"]],
  [["✓ ", 2, true], ["412 passed", 2], ["  "], ["✗ ", 1, true], ["0 failed", "dim"], ["  "], ["! ", 3, true], ["1 skipped", 3]],
  [...ps()],
];

export function Schemes({ featured, count }: { featured: Scheme[]; count: number }) {
  const [all, setAll] = useState<Scheme[]>(featured);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [worn, setWorn] = useState<string>(featured[0][0]);
  const [look, setL] = useState<LookName>("glass");
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => subscribe((s) => { if (s.scheme) setWorn(s.scheme[0]); setL(s.look); }), []);
  // the catalogue comes when the picker is near
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      loadSchemes().then(setAll).catch(() => {});
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return all;
    // fzf-ish: every character in order
    const re = new RegExp(s.split("").map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*?"), "i");
    return all.filter((x) => re.test(x[0]));
  }, [all, q]);

  // start the cursor on the scheme being worn
  useEffect(() => {
    if (q) return;
    const i = all.findIndex((x) => x[0] === worn);
    if (i >= 0) setHi(i);
  }, [all, worn, q]);

  useEffect(() => {
    const ul = list.current;
    const li = ul?.querySelector<HTMLElement>(".on");
    if (!ul || !li) return;
    // keep the cursor row in view inside the list only; never scroll the page
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [hi, matches]);

  const s = matches[Math.min(hi, matches.length - 1)] ?? featured[0];
  const [, , paper, ink, cur, sel] = s;
  const ansi = s.slice(7) as string[];
  const colour = (c: C | undefined, bold?: boolean) =>
    c === undefined || c === "ink" ? `#${ink}` : c === "dim" ? `#${mix(ink, paper, 0.45)}` : `#${ansi[bold && c < 8 ? c + 8 : c]}`;

  const wear = (x: Scheme) => setScheme(x);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)); }
    else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "PageDown") { e.preventDefault(); setHi((h) => Math.min(h + 10, matches.length - 1)); }
    else if (e.key === "PageUp") { e.preventDefault(); setHi((h) => Math.max(h - 10, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (matches[hi]) wear(matches[hi]); }
    else if (e.key === "Tab") { e.preventDefault(); const r = Math.floor(Math.random() * matches.length); setHi(r); if (matches[r]) wear(matches[r]); }
    else if (e.key === "Escape") { if (q) setQ(""); else resetSession(featured[0]); }
  };

  return (
    <div className="fzf">
      <div className="fzf-main">
        <div className="fzf-list">
          <ul ref={list} role="listbox" aria-label="colour schemes">
            {matches.slice(0, 400).map((x, i) => (
              <li
                key={x[0]}
                role="option"
                aria-selected={i === hi}
                className={`${i === hi ? "on" : ""}${x[0] === worn ? " worn" : ""}`}
                onMouseEnter={() => setHi(i)}
                onClick={() => { setHi(i); wear(x); }}
              >
                <span className="gt">{i === hi ? "▌" : " "}</span>
                <span className="dots" aria-hidden="true">
                  {[1, 2, 3, 4, 5, 6].map((j) => <i key={j} style={{ background: `#${x[7 + j]}` }} />)}
                </span>
                <span className="nm">{x[0]}</span>
                {x[0] === worn && <span className="tag">worn</span>}
              </li>
            ))}
          </ul>
          <div className="fzf-info">
            <span className="f3">{matches.length}/{all.length === featured.length ? count : all.length}</span>
            <span className="fzf-rule" />
          </div>
          <label className="fzf-q">
            <span className="f4 b">&gt;</span>
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setHi(0); }}
              onKeyDown={onKey}
              placeholder="filter: type, ↑ ↓, Enter wears it"
              spellCheck={false}
              autoComplete="off"
              aria-label="filter the schemes"
            />
          </label>
        </div>
        <div className="fzf-preview" style={{ background: `#${paper}`, color: `#${ink}` }} aria-label={`preview of ${s[0]}`}>
          <div className="pv-bar" style={{ borderColor: `#${mix(paper, ink, 0.15)}`, color: `#${mix(ink, paper, 0.4)}` }}>
            {s[0]}{s[1] ? " · light" : ""}
          </div>
          <div className="pv-screen">
            {SAMPLE.map((l, r) => (
              <div key={r}>
                {l.map(([t, c, b], k) => <span key={k} style={{ color: colour(c, b), fontWeight: b ? 700 : 400 }}>{t}</span>)}
                {r === SAMPLE.length - 1 && <span className="pv-cur" style={{ background: `#${cur}` }}> </span>}
              </div>
            ))}
            <div className="pv-sel"><span style={{ background: `#${sel}` }}>selected text looks like this</span></div>
            <div className="pv-pal">
              {ansi.slice(0, 16).map((c, i) => <i key={i} style={{ background: `#${c}` }} title={`colour ${i}: #${c}`} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="fzf-keys faint">
        <span><b className="f2">enter</b> wear it</span>
        <span><b className="f2">tab</b> random</span>
        <span><b className="f2">esc</b> back to {featured[0][0]}</span>
        <span className="looks" role="radiogroup" aria-label="look">
          look{" "}
          {LOOKS.map((l) => (
            <button key={l.name} role="radio" aria-checked={look === l.name} className={look === l.name ? "on" : ""} onClick={() => setLook(l.name)}>
              [{look === l.name ? "x" : " "}] {l.name}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
