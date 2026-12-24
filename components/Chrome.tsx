"use client";

// The desktop around the window: a status bar along the top (as waybar or
// the macOS menu bar would be) and the window's own tab bar. The bar's title
// follows the command in view, as a shell sets a terminal's title (OSC 2);
// click it and it lists every prompt on the page, to jump to one. alt+↑ and
// alt+↓ (or hand's own ctrl+shift+z / x) walk them, prompt to prompt.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { LOOKS, restore, setLook, subscribe } from "@/lib/theme";
import { TabsFill, WinButtons } from "./Window";

type Stop = { el: HTMLElement; text: string; sub: boolean; mark: string };

/** The page's prompts; on a page that is one long document, its sections too. */
function stops(): Stop[] {
  const blocks = [...document.querySelectorAll<HTMLElement>(".screen [data-title]")].filter((b) => b.offsetParent);
  const els = blocks.length > 2 ? blocks : [...document.querySelectorAll<HTMLElement>(".screen [data-title], .screen .md h2")].filter((b) => b.offsetParent);
  return els.map((el) => {
    const head = el.tagName === "H2";
    const text = head ? [...el.childNodes].filter((n) => !(n instanceof Element && n.classList.contains("anchor"))).map((n) => n.textContent).join("").trim() : el.dataset.title || "";
    const sub = !el.matches(".blk");
    return { el, text, sub, mark: head ? "##" : sub ? "•" : "❯" };
  });
}

// where a glide is heading, so quick presses walk on from there, not from
// wherever it is passing: kept while the page is still moving, dropped the
// moment you scroll it yourself
let heading: { el: HTMLElement; t: number } | null = null;
let scrolled = 0;
const gliding = () => !!heading && (performance.now() - heading.t < 700 || performance.now() - scrolled < 150);

function arrive(el: HTMLElement) {
  heading = { el, t: performance.now() };
  el.closest<HTMLElement>(".blk")?.classList.add("go", "instant");
  el.scrollIntoView({ block: "start", behavior: "smooth" });
  const lit = el.matches(".blk") ? "flash" : "found";
  el.classList.remove(lit);
  void el.offsetWidth;
  el.classList.add(lit);
}

/** The prompt before or after the one being read. */
function hop(d: 1 | -1) {
  const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 86;
  const blks = [...document.querySelectorAll<HTMLElement>(".screen .blk")].filter((b) => b.offsetParent);
  const tops = blks.map((b) => b.getBoundingClientRect().top);
  let i = -1;
  const from = gliding() ? blks.indexOf(heading!.el.closest<HTMLElement>(".blk") ?? heading!.el) : -1;
  if (from >= 0) i = from + d < blks.length ? from + d : -1;
  else if (d > 0) i = tops.findIndex((t) => t > line + 8);
  else tops.forEach((t, k) => { if (t < line - 8) i = k; });
  if (i >= 0) arrive(blks[i]);
  else { heading = null; window.scrollTo({ top: d > 0 ? document.documentElement.scrollHeight : 0, behavior: "smooth" }); }
}

export function TopBar({ def, tag }: { def: Scheme; tag: string }) {
  const [scheme, setS] = useState<Scheme>(def);
  const [look, setL] = useState<string>("glass");
  const [title, setTitle] = useState("~/hand");
  const [menu, setMenu] = useState<{ list: Stop[]; at: number } | null>(null);
  const [size, setSize] = useState("");
  const [clock, setClock] = useState("");
  const probe = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const path = usePathname();

  useEffect(() => {
    restore(def);
    return subscribe((s) => { if (s.scheme) setS(s.scheme); setL(s.look); });
  }, [def]);

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
    tick();
    const t = setInterval(tick, 10_000);
    return () => clearInterval(t);
  }, []);

  // The window's size in cells, as hand reports it while you resize.
  useEffect(() => {
    const m = () => {
      const scr = document.querySelector<HTMLElement>(".screen");
      const r = probe.current?.getBoundingClientRect();
      if (!scr || !r?.width) return;
      const cs = getComputedStyle(scr);
      const w = scr.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setSize(`${Math.floor(w / (r.width / 10))}×${Math.floor(innerHeight / r.height)}`);
    };
    m();
    addEventListener("resize", m);
    document.fonts?.ready.then(m);
    return () => removeEventListener("resize", m);
  }, []);

  // The title: whichever command is in view.
  useEffect(() => {
    const blocks = [...document.querySelectorAll<HTMLElement>("[data-title]")];
    if (!blocks.length) return;
    let raf = 0;
    const pick = () => {
      raf = 0;
      let t = blocks[0];
      for (const b of blocks) if (b.getBoundingClientRect().top < innerHeight * 0.35) t = b;
      setTitle(t.dataset.title || "");
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(pick); };
    pick();
    addEventListener("scroll", kick, { passive: true });
    return () => { removeEventListener("scroll", kick); cancelAnimationFrame(raf); };
  }, [path]);

  // prompt to prompt, with hand's keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const alt = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown");
      const hands = e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (e.code === "KeyZ" || e.code === "KeyX");
      if (!alt && !hands) return;
      if (document.body.matches(".win-min, .win-closed") || document.querySelector(".find, .look")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      hop(e.key === "ArrowDown" || e.code === "KeyX" ? 1 : -1);
    };
    addEventListener("keydown", onKey, true);
    const onScroll = () => { scrolled = performance.now(); };
    const mine = () => { heading = null; };
    const onNav = (e: KeyboardEvent) => { if (!e.altKey && /^(Arrow|Page|Home|End| )/.test(e.key)) heading = null; };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("wheel", mine, { passive: true });
    addEventListener("touchstart", mine, { passive: true });
    addEventListener("pointerdown", mine, { passive: true });
    addEventListener("keydown", onNav);
    return () => {
      removeEventListener("keydown", onKey, true); removeEventListener("scroll", onScroll); removeEventListener("wheel", mine);
      removeEventListener("touchstart", mine); removeEventListener("pointerdown", mine); removeEventListener("keydown", onNav);
    };
  }, []);

  const openMenu = useCallback(() => {
    const list = stops();
    if (!list.length) return;
    let at = 0;
    list.forEach((s, i) => { if (s.el.getBoundingClientRect().top < innerHeight * 0.35) at = i; });
    setMenu({ list, at });
  }, []);
  useEffect(() => setMenu(null), [path]);
  useEffect(() => {
    if (!menu) return;
    pop.current?.querySelector<HTMLElement>(".on")?.focus({ preventScroll: true });
    const away = (e: Event) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setMenu(null); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "ArrowDown" && e.key !== "ArrowUp") { if (e.key.length === 1) setMenu(null); return; }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") { setMenu(null); btn.current?.focus({ preventScroll: true }); return; }
      const items = [...(pop.current?.querySelectorAll<HTMLElement>("button") ?? [])];
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
    };
    addEventListener("pointerdown", away);
    addEventListener("keydown", onKey, true);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", onKey, true); };
  }, [menu]);

  const a = scheme.slice(7) as string[];
  const cycle = () => {
    const i = LOOKS.findIndex((l) => l.name === look);
    setLook(LOOKS[(i + 1) % LOOKS.length].name);
  };

  return (
    <header className="top">
      <span ref={probe} className="probe" aria-hidden="true">0123456789</span>
      <Link href="/" className="top-app">
        <img src="/logo.svg" alt="hand" height={11} />
      </Link>
      <button
        ref={btn} type="button" className="top-title" aria-haspopup="menu" aria-expanded={!!menu}
        title="the window title, set by the command in view: click for every prompt on this page"
        onClick={() => (menu ? setMenu(null) : openMenu())}
      >
        <span>hand — {title}</span> <span className="top-caret" aria-hidden="true">{menu ? "▴" : "▾"}</span>
      </button>
      {menu && (
        <div ref={pop} className="jump" role="menu" aria-label="the prompts on this page">
          {menu.list.map((s, i) => (
            <button
              key={i} type="button" role="menuitem" className={`${s.sub ? "sub" : ""}${i === menu.at ? " on" : ""}`}
              onClick={() => { setMenu(null); arrive(s.el); }}
            >
              <span className="jump-p" aria-hidden="true">{s.mark}</span> {s.text}
            </button>
          ))}
          <div className="jump-keys"><kbd>alt+↑</kbd> <kbd>alt+↓</kbd> prompt to prompt, as in hand</div>
        </div>
      )}
      <span className="top-right">
        <Link href="/#schemes" className="top-seg bar-scheme" title="colour scheme: pick another with fzf below, or type colo {name}">
          <span className="dots" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ background: `#${a[i]}` }} />)}
          </span>
          <span className="hide-sm">{scheme[0]}</span>
        </Link>
        <button className="top-seg" onClick={cycle} title="the window's look: click for the next">{look}</button>
        <span className="top-seg hide-sm" title="the window, in cells">{size}</span>
        <Link className="top-seg top-get hide-sm" href="/#download" title={`download hand ${tag}`}>⤓ {tag}</Link>
        <span className="top-seg bar-clock">{clock}</span>
      </span>
    </header>
  );
}

const TABS = [
  ["/", "~/hand"],
  ["/docs/", "docs"],
  ["/benchmarks/", "vtebench"],
  ["/releases/", "changelog"],
] as const;

export function Tabs() {
  const path = usePathname();
  const at = (h: string) => (h === "/" ? path === "/" : path.startsWith(h.slice(0, -1)));
  return (
    <nav className="tabs" aria-label="pages">
      {TABS.map(([h, label], i) => (
        <Link
          key={h} href={h} className={`tab${at(h) ? " on" : ""}`} aria-current={at(h) ? "page" : undefined}
          onClick={(e) => {
            // the tab you are in: back to its top
            if (path.replace(/\/$/, "") !== h.replace(/\/$/, "") || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span className="tab-n">{i + 1}</span> {label}
        </Link>
      ))}
      <TabsFill />
      <WinButtons />
    </nav>
  );
}
