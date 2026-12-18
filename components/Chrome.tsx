"use client";

// The desktop around the window: a status bar along the top (as waybar or
// the macOS menu bar would be) and the window's own tab bar. The bar's title
// follows the command in view, as a shell sets a terminal's title (OSC 2).

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { LOOKS, restore, setLook, subscribe } from "@/lib/theme";

export function TopBar({ def, tag }: { def: Scheme; tag: string }) {
  const [scheme, setS] = useState<Scheme>(def);
  const [look, setL] = useState<string>("glass");
  const [title, setTitle] = useState("~/hand");
  const [size, setSize] = useState("");
  const [clock, setClock] = useState("");
  const probe = useRef<HTMLSpanElement>(null);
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

  const a = scheme.slice(7) as string[];
  const cycle = () => {
    const i = LOOKS.findIndex((l) => l.name === look);
    setLook(LOOKS[(i + 1) % LOOKS.length].name);
  };

  return (
    <header className="top">
      <span ref={probe} className="probe" aria-hidden="true">0123456789</span>
      <Link href="/" className="top-app">
        <img src="/icon.png" alt="" width={16} height={16} />
        <b>hand</b>
      </Link>
      <span className="top-title" title="the window title, set by the command in view">
        hand — {title}
      </span>
      <span className="top-right">
        <Link href="/#schemes" className="top-seg bar-scheme" title="colour scheme: pick another with fzf below, or type colo {name}">
          <span className="dots" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ background: `#${a[i]}` }} />)}
          </span>
          <span className="hide-sm">{scheme[0]}</span>
        </Link>
        <button className="top-seg" onClick={cycle} title="the window's look: click for the next">{look}</button>
        <span className="top-seg hide-sm" title="the window, in cells">{size}</span>
        <a className="top-seg hide-sm" href="https://github.com/1ay1/hand" title="source">{tag}</a>
        <span className="top-seg bar-clock">{clock}</span>
      </span>
    </header>
  );
}

const TABS = [
  ["/", "~/hand"],
  ["/benchmarks/", "vtebench"],
  ["/releases/", "changelog"],
] as const;

export function Tabs() {
  const path = usePathname();
  const at = (h: string) => (h === "/" ? path === "/" : path.startsWith(h.slice(0, -1)));
  return (
    <nav className="tabs" aria-label="pages">
      {TABS.map(([h, label], i) => (
        <Link key={h} href={h} className={`tab${at(h) ? " on" : ""}`} aria-current={at(h) ? "page" : undefined}>
          <span className="tab-n">{i + 1}</span> {label}
        </Link>
      ))}
      <span className="tabs-fill" />
      <span className="ctl" aria-hidden="true"><i>–</i><i>□</i><i>×</i></span>
    </nav>
  );
}
