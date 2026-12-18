"use client";

// hand's minimap: "a scrollbar that maps prompts, failures and search hits".
// Here it maps the page: every line of text drawn in its own colour, the
// pictures as pictures, each prompt marked green (red when it failed), and
// the part you're looking at lit. Click or drag it to go there.

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { subscribe } from "@/lib/theme";

const W = 64; // px, the drawing's width

export function Minimap() {
  const cv = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const geo = useRef({ top: 0, s: 0.05, h: 0 });
  const [off, setOff] = useState(false);
  const path = usePathname();

  useEffect(() => {
    try { setOff(localStorage.getItem("hand.mm") === "off"); } catch {}
    const t = () => setOff((o) => {
      try { localStorage.setItem("hand.mm", o ? "on" : "off"); } catch {}
      return !o;
    });
    addEventListener("hand:minimap", t);
    return () => removeEventListener("hand:minimap", t);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("no-mm", off);
  }, [off]);

  useEffect(() => {
    if (off) return;
    const c = cv.current!, g = c.getContext("2d")!;
    const screen = document.querySelector<HTMLElement>(".screen");
    if (!screen) return;
    const icon = new Image();
    icon.src = "/icon.png";
    let raf = 0, timer: ReturnType<typeof setTimeout> | undefined;

    const thumb = () => {
      const { top, s } = geo.current;
      const v = view.current!;
      v.style.transform = `translateY(${Math.max(0, (scrollY - top) * s)}px)`;
      v.style.height = `${innerHeight * s}px`;
    };

    const paint = () => {
      if (matchMedia("(max-width: 1000px)").matches) return;
      const sr = screen.getBoundingClientRect();
      const top = sr.top + scrollY, left = sr.left;
      const room = innerHeight - 110;
      const s = Math.min(W / sr.width, room / sr.height);
      const h = Math.ceil(sr.height * s);
      geo.current = { top, s, h };
      const d = devicePixelRatio || 1;
      c.width = W * d; c.height = h * d;
      c.style.width = `${W}px`; c.style.height = `${h}px`;
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, W, h);
      const X = (x: number) => (x - left) * s, Y = (y: number) => (y - sr.top) * s;

      // text: one bar per line box of every text node, in its colour
      const colours = new Map<Element, string>();
      const list = screen.querySelector(".fzf-list ul")?.getBoundingClientRect();
      const walk = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.nodeValue?.trim()) continue;
        const p = n.parentElement!;
        if (p.closest(".sr-only, .mm, .shell .menu")) continue;
        let col = colours.get(p);
        if (!col) { col = getComputedStyle(p).color; colours.set(p, col); }
        range.selectNodeContents(n);
        g.fillStyle = col;
        g.globalAlpha = 0.75;
        for (const r of range.getClientRects()) {
          if (list && p.closest(".fzf-list") && (r.bottom < list.top || r.top > list.bottom)) continue;
          g.fillRect(X(r.left), Y(r.top + r.height * 0.25), Math.max(1, r.width * s), Math.max(1, r.height * s * 0.55));
        }
      }
      g.globalAlpha = 1;

      // the pictures, the colour swatches, the race, the button
      for (const el of screen.querySelectorAll<HTMLElement>("img, video, .art, .pal i, .pv-pal i, .bar-fill, .get-btn, .fzf-preview")) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const x = X(r.left), y = Y(r.top), w = r.width * s, hh = Math.max(1, r.height * s);
        if (el.classList.contains("art")) { if (icon.complete) g.drawImage(icon, x, y, w, hh); continue; }
        if (el instanceof HTMLImageElement && el.complete) { try { g.drawImage(el, x, y, w, hh); continue; } catch {} }
        if (el instanceof HTMLVideoElement && el.readyState >= 2) { try { g.drawImage(el, x, y, w, hh); continue; } catch {} }
        const cs = getComputedStyle(el);
        g.fillStyle = cs.backgroundColor !== "rgba(0, 0, 0, 0)" ? cs.backgroundColor : "rgba(127,127,127,.35)";
        g.globalAlpha = el.classList.contains("fzf-preview") ? 0.6 : 1;
        g.fillRect(x, y, w, hh);
        g.globalAlpha = 1;
      }

      // the prompts: green, or red when the command failed
      const css = getComputedStyle(document.documentElement);
      for (const b of screen.querySelectorAll<HTMLElement>(".blk:not(.live)")) {
        const r = b.getBoundingClientRect();
        if (!r.height) continue;
        g.fillStyle = css.getPropertyValue(b.classList.contains("err") ? "--c1" : "--c2").trim();
        g.fillRect(0, Y(r.top), 3, Math.max(3, 20 * s));
      }
      thumb();
    };

    const soon = () => { clearTimeout(timer); timer = setTimeout(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }, 200); };
    const onScroll = () => requestAnimationFrame(thumb);
    paint();
    icon.onload = soon;
    document.fonts?.ready.then(soon);
    const mo = new MutationObserver((rs) => { if (rs.some((r) => !(r.target as Element).classList?.contains("caret"))) soon(); });
    mo.observe(screen, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    const unsub = subscribe(soon);
    addEventListener("resize", soon);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("load", soon);
    return () => {
      mo.disconnect(); unsub(); clearTimeout(timer); cancelAnimationFrame(raf);
      removeEventListener("resize", soon); removeEventListener("scroll", onScroll); removeEventListener("load", soon);
    };
  }, [off, path]);

  // click or drag: go there (the middle of the view lands where you point)
  const go = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = cv.current!.getBoundingClientRect();
    const { top, s } = geo.current;
    window.scrollTo({ top: top + (e.clientY - r.top) / s - innerHeight / 2, behavior: "instant" as ScrollBehavior });
  };
  const hover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = cv.current!.getBoundingClientRect();
    const { top, s } = geo.current;
    const y = top + (e.clientY - r.top) / s;
    let label = "";
    for (const b of document.querySelectorAll<HTMLElement>(".screen .blk:not(.live)")) {
      if (b.getBoundingClientRect().top + scrollY <= y + 4) label = b.dataset.title || b.querySelector(".cmd")?.textContent || "";
    }
    const t = tip.current!;
    t.textContent = label;
    t.style.transform = `translateY(${e.clientY - r.top - 9}px)`;
    t.style.opacity = label ? "1" : "0";
    if (e.buttons === 1) go(e);
  };

  if (off) return null;
  return (
    <aside className="mm" aria-hidden="true">
      <div
        className="mm-in"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); go(e); }}
        onPointerMove={hover}
        onPointerLeave={() => { if (tip.current) tip.current.style.opacity = "0"; }}
      >
        <canvas ref={cv} />
        <div ref={view} className="mm-view" />
        <div ref={tip} className="mm-tip" />
      </div>
    </aside>
  );
}
