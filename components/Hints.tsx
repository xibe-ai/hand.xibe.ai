"use client";

// hand's hints (ctrl+shift+space): every link on screen gets a label; type
// it to open, or hold shift to copy. Here the labels go on the page's links,
// buttons and commands, in the scheme's accent, and Esc (or a scroll) puts
// them away.

import { useCallback, useEffect, useRef, useState } from "react";

type Hint = { el: HTMLElement; label: string; x: number; y: number };
const KEYS = "asdfghjklqwertyuiopzxcvbnm";

function labels(n: number) {
  if (n <= KEYS.length) return [...KEYS].slice(0, n);
  const out: string[] = [];
  for (const a of KEYS) for (const b of KEYS) { out.push(a + b); if (out.length === n) return out; }
  return out;
}

export function Hints() {
  const [hints, setHints] = useState<Hint[] | null>(null);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const live = useRef<Hint[] | null>(null);
  live.current = hints;

  const start = useCallback(() => {
    const seen = new Set<HTMLElement>();
    const els = [...document.querySelectorAll<HTMLElement>("a[href], button, input, [data-run]")].filter((el) => {
      if (seen.has(el) || el.closest(".hints-ui")) return false;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 30 || r.top > innerHeight - 8 || r.right < 0 || r.left > innerWidth) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.opacity === "0") return false;
      // a hidden-by-typing output block shows nothing yet
      if (el.closest(".blk:not(.go):not(.now):not(.instant) .out")) return false;
      seen.add(el);
      return true;
    });
    if (!els.length) return;
    const ls = labels(els.length);
    setTyped("");
    setNote("");
    setHints(els.map((el, i) => {
      const r = el.getBoundingClientRect();
      return { el, label: ls[i], x: Math.max(2, r.left - 4), y: Math.max(32, r.top - 6) };
    }));
  }, []);

  const stop = useCallback(() => { setHints(null); setTyped(""); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.code === "Space" || e.key === " ")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (live.current) stop(); else start();
        return;
      }
      const hs = live.current;
      if (!hs) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") { stop(); return; }
      if (e.key === "Backspace") { setTyped((t) => t.slice(0, -1)); return; }
      const k = e.key.toLowerCase();
      if (k.length !== 1 || !KEYS.includes(k)) return;
      setTyped((t) => {
        const q = t + k;
        const m = hs.filter((h) => h.label.startsWith(q));
        if (!m.length) { queueMicrotask(stop); return ""; }
        if (m.length === 1 && m[0].label === q) {
          const { el } = m[0];
          queueMicrotask(() => {
            stop();
            const href = el instanceof HTMLAnchorElement ? el.href : "";
            if (e.shiftKey && href) {
              navigator.clipboard?.writeText(href).then(() => { setNote(`copied ${href}`); }, () => {});
            } else if (el instanceof HTMLInputElement) el.focus();
            else el.click();
          });
        }
        return q;
      });
    };
    // labels ride along with the page as it scrolls
    let raf = 0;
    const onScroll = () => {
      if (!live.current || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setHints((hs) => hs && hs.map((h) => {
          const r = h.el.getBoundingClientRect();
          return { ...h, x: Math.max(2, r.left - 4), y: r.top - 6 };
        }));
      });
    };
    const onAsk = () => start();
    addEventListener("keydown", onKey, true);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", stop);
    addEventListener("hand:hints", onAsk);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("keydown", onKey, true);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", stop);
      removeEventListener("hand:hints", onAsk);
    };
  }, [start, stop]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 2200);
    return () => clearTimeout(t);
  }, [note]);

  if (!hints) return note ? <div className="hints-bar hints-ui" role="status">{note}</div> : null;
  return (
    <div className="hints-ui" onClick={stop}>
      {hints.filter((h) => h.label.startsWith(typed)).map((h) => (
        <span key={h.label} className="hint" style={{ left: h.x, top: h.y }}>
          <b>{h.label.slice(0, typed.length)}</b>{h.label.slice(typed.length)}
        </span>
      ))}
      <div className="hints-bar" role="status">
        <b className="acc">HINTS</b> type a label to open · <b>shift</b> copies the link · <b>esc</b> leaves
      </div>
    </div>
  );
}
