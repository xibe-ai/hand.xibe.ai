"use client";

// Search over every doc, as fzf over ripgrep: `/` or ctrl+k on any page, `rg
// {words}` at the prompt. Matches on the left, the section itself on the
// right, the words lit. The index (public/docs.json) is made from the same
// markdown as the pages and fetched the first time it is wanted.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/components/Analytics";

type Row = [href: string, page: string, heading: string, text: string];
type Hit = { row: Row; score: number };
// the front page's own sections, so the search knows the whole site
const SITE: Row[] = [
  ["/#download", "download", "", "Download hand: macOS .dmg (Apple silicon, Intel), Windows installer and portable zip (x64, ARM), Linux .deb, .rpm, Arch package and tar.gz (x86_64, arm64). Checksums. Install."],
  ["/#demo", "demo.mp4", "", "hand in motion: a 52 second video, unedited. Watch the demo."],
  ["/#speed", "vtebench", "", "Speed: hand against every other terminal on vtebench, workload by workload, and the race. Benchmark, performance, fast."],
  ["/#schemes", "schemes", "", "Every colour scheme hand ships, previewed live; wear one on this site. Themes, colors, looks: solid, glass, frosted, clear."],
  ["/#features", "features", "", "What hand does, in one list: glass, type, cursor, motion, floods, gpu, scrolling, panes, minimap, hints, shell, paste guard, find, protocols, keys, platforms."],
  ["/#shots", "screenshots", "", "Pictures of hand: panes, the minimap, hints, the settings."],
  ["/#config", "hand.vibe", "", "The config file: every setting as plain text. Configuration."],
  ["/#build", "build from source", "", "git clone --recursive, cmake, C++26, clang. Compile hand yourself."],
];

let index: Promise<Row[]> | null = null;
const load = () => (index ??= fetch("/docs.json").then((r) => {
  if (!r.ok) throw new Error(String(r.status));
  return (r.json() as Promise<Row[]>).then((rows) => [...rows, ...SITE]);
}).catch((e) => { index = null; throw e; }));

/** Opens the search, with words already typed if there are any. */
export const findDocs = (q = "") => dispatchEvent(new CustomEvent("hand:docs", { detail: q }));

export function FindButton() {
  return (
    <button type="button" className="find-btn" onClick={() => findDocs()}>
      <span className="f2">rg</span> <span className="faint">search the docs</span> <kbd>/</kbd>
    </button>
  );
}

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

function search(rows: Row[], q: string): Hit[] {
  const ws = words(q);
  if (!ws.length) return rows.filter((r) => !r[2]).map((row) => ({ row, score: 0 }));   // the pages
  const hits: Hit[] = [];
  for (const row of rows) {
    const page = row[1].toLowerCase(), head = row[2].toLowerCase(), text = row[3].toLowerCase();
    let score = 0;
    for (const w of ws) {
      const h = head.indexOf(w), p = page.indexOf(w), t = text.indexOf(w);
      if (h < 0 && p < 0 && t < 0) { score = -1; break; }
      const starts = (s: string, i: number) => i === 0 || (i > 0 && !/[\p{L}\p{N}]/u.test(s[i - 1]));
      if (h >= 0) score += starts(head, h) ? 60 : 35;
      if (p >= 0) score += (starts(page, p) ? 30 : 15) + (head ? 0 : 25);
      if (t >= 0) score += (starts(text, t) ? 12 : 4) + Math.min(6, text.split(w).length - 1);
    }
    if (score < 0) continue;
    if (ws.length > 1 && (head + "\n" + text).includes(ws.join(" "))) score += 40;   // the phrase itself
    if (row[0].startsWith("/releases/")) score *= 0.5;   // old news last
    hits.push({ row, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 60);
}

function Lit({ text, ws }: { text: string; ws: string[] }) {
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{text.split(re).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : s))}</>;
}

/** The section's text from just before its first match. */
function around(text: string, ws: string[]) {
  const low = text.toLowerCase();
  const first = Math.min(...ws.map((w) => low.indexOf(w)).filter((i) => i >= 0), Infinity);
  if (!Number.isFinite(first) || first < 420) return text.slice(0, 1800);
  const from = text.lastIndexOf(" ", first - 200) + 1;
  return "… " + text.slice(from, from + 1800);
}

export function DocsFind() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const router = useRouter();

  const close = useCallback(() => { setOpen(false); back.current?.focus?.({ preventScroll: true }); }, []);

  useEffect(() => {
    const show = (text: string) => {
      back.current = document.activeElement as HTMLElement | null;
      setQ(text); setSel(0); setError(false); setOpen(true);
      load().then(setRows, () => setError(true));
    };
    const onAsk = (e: Event) => show((e as CustomEvent<string>).detail || "");
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable]");
      const slash = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing;
      const k = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k";
      if (!slash && !k) return;
      if (document.body.matches(".win-min, .win-closed")) return;   // a key opens the window first
      e.preventDefault();
      e.stopImmediatePropagation();   // not a letter for the prompt
      show("");
    };
    addEventListener("hand:docs", onAsk);
    addEventListener("keydown", onKey, true);
    return () => { removeEventListener("hand:docs", onAsk); removeEventListener("keydown", onKey, true); };
  }, []);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = was; };
  }, [open]);

  const hits = useMemo(() => (rows ? search(rows, q) : []), [rows, q]);
  const ws = useMemo(() => words(q), [q]);
  const cur = hits[Math.min(sel, hits.length - 1)]?.row;
  useEffect(() => { list.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" }); }, [sel, hits]);

  const go = (row: Row | undefined) => {
    if (!row) return;
    track("docs-search", { q: q.slice(0, 60), to: row[0] });
    setOpen(false);
    router.push(row[0]);
    // light the section once its page is there
    const [path, id] = row[0].split("#");
    if (!id) return;
    const until = performance.now() + 4000;
    const look = () => {
      const el = location.pathname === path ? document.getElementById(id) : null;
      if (el) { el.classList.remove("found"); void el.offsetWidth; el.classList.add("found"); }
      else if (performance.now() < until) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  };

  if (!open) return null;
  const move = (d: number) => setSel((s) => Math.max(0, Math.min(hits.length - 1, Math.min(s, hits.length - 1) + d)));
  const onKey = (e: React.KeyboardEvent) => {
    const ctrl = e.ctrlKey && !e.altKey && !e.metaKey ? e.key.toLowerCase() : "";
    if (e.key === "Escape" || ctrl === "c" && !getSelection()?.toString()) close();
    else if (e.key === "ArrowDown" || ctrl === "n" || ctrl === "j") move(1);
    else if (e.key === "ArrowUp" || ctrl === "p") move(-1);
    else if (e.key === "PageDown") move(10);
    else if (e.key === "PageUp") move(-10);
    else if (e.key === "Enter" && !e.nativeEvent.isComposing) go(cur);
    else if (e.key === "Tab") { /* the picker is one field: focus stays */ }
    else return;
    e.preventDefault();
  };
  return (
    <div className="find" role="dialog" aria-modal="true" aria-label="search the docs" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="find-box" onKeyDown={onKey}>
        <label className="find-q">
          <span className="f2">rg</span>
          <input
            ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }}
            role="combobox" aria-expanded="true" aria-controls="find-list" aria-activedescendant={cur ? `find-${Math.min(sel, hits.length - 1)}` : undefined}
            aria-label="search the docs" placeholder="a key, a setting, a word" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
          />
          <span className="faint">{rows ? `${hits.length}/${rows.length}` : ""}</span>
        </label>
        <div className="find-main">
          <ul id="find-list" ref={list} role="listbox" aria-label="matches">
            {hits.map(({ row }, i) => (
              <li
                key={row[0] + row[2] + i} id={`find-${i}`} role="option" aria-selected={row === cur} className={row === cur ? "on" : ""}
                onMouseMove={() => { if (i !== sel) setSel(i); }} onClick={() => go(row)}
              >
                <span className="find-page"><Lit text={row[1]} ws={ws} /></span>
                {row[2] && <span className="find-head"><Lit text={row[2]} ws={ws} /></span>}
              </li>
            ))}
            {rows && !hits.length && <li className="none">no section has {ws.length > 1 ? "all of those words" : "that word"}</li>}
            {error && <li className="none f1">rg: docs.json: could not be read. Try again.</li>}
          </ul>
          <div className="find-pv" aria-hidden="true">{cur && <Lit text={around(cur[3], ws)} ws={ws} />}</div>
        </div>
        <div className="find-keys faint"><span><kbd>↑↓</kbd> move</span><span><kbd>enter</kbd> open</span><span><kbd>esc</kbd> leave</span></div>
      </div>
    </div>
  );
}

/** The copy buttons in rendered markdown, and any command marked data-clip
 * (click it and it is on the clipboard): one listener for all of them. */
export function DocsCopy() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const c = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-clip]");
      if (c) {
        navigator.clipboard?.writeText(c.dataset.clip!).then(() => {
          c.dataset.done = "";
          setTimeout(() => { delete c.dataset.done; }, 1400);
        }, () => {});
        return;
      }
      const b = (e.target as HTMLElement | null)?.closest?.<HTMLButtonElement>("button[data-copy]");
      const text = b?.parentElement?.querySelector("pre")?.textContent;
      if (!b || !text) return;
      navigator.clipboard?.writeText(text.replace(/\n$/, "")).then(() => {
        b.textContent = "copied";
        setTimeout(() => { b.textContent = "copy"; }, 1400);
      }, () => {});
    };
    addEventListener("click", onClick);
    return () => removeEventListener("click", onClick);
  }, []);
  return null;
}
