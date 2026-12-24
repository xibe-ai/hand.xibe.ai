"use client";

// The page's scrollbar is hand's: mayag's scrollback_bar
// (external/mayag/include/mayag/widget/scrollback_bar.hpp), ported to a canvas
// at the right edge where the browser's was. At rest a 14 px strip
// (kMinimapRest); the pointer near it opens it to 96 px (kMinimapOpen) with
// hand's easing (22/s). It draws the page as its own coloured text runs, each
// command's output as a status stripe (green ok, red failed), a hairline at
// every prompt when open, and the viewport as an accent frame with a grip and
// corner ticks. A click glides there (~100 ms), a drag follows the pointer
// exactly, and hovering peeks at the command there. `minimap` at the prompt
// turns the map off, leaving a plain bar.

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { mix, subscribe } from "@/lib/theme";

const REST = 14, OPEN = 96; // src/app/detail.hpp
type Run = { y: number; h: number; x0: number; x1: number; rgb: string; img?: CanvasImageSource; block?: boolean };
type Span = { y0: number; y1: number; err: boolean; title: string };

export function Scrollbar() {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => {
    const el = box.current!, c = cv.current!, g = c.getContext("2d")!, tp = tip.current!;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rest = coarse ? 6 : REST;
    let map = true;
    try { map = localStorage.getItem("hand.mm") !== "off"; } catch {}

    let runs: Run[] = [], spans: Span[] = [], docH = 1;
    let w = rest, want = false, held = false, hoverY = -1;
    let goal: number | null = null;
    let raf = 0, last = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const pal = { paper: "000000", ink: "ffffff", accent: "ffffff", red: "ff0000", green: "00ff00" };
    // the strip is a sticky column on the window's right edge, under the tabs
    const top = () => el.getBoundingClientRect().top;
    const H = () => Math.max(1, el.clientHeight);
    const icon = new Image();
    if (document.querySelector(".screen .art")) icon.src = "/icon.png";

    const readPal = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (n: string, d: string) => cs.getPropertyValue(n).trim().replace("#", "") || d;
      pal.paper = v("--paper", "000000"); pal.ink = v("--ink", "ffffff"); pal.accent = v("--accent", "ffffff");
      pal.red = v("--c1", "ff5555"); pal.green = v("--c2", "55ff55");
    };

    // the page, summarised into runs and spans (on content change, not per frame)
    const collect = () => {
      readPal();
      docH = Math.max(1, document.documentElement.scrollHeight);
      runs = []; spans = [];
      const screen = document.querySelector<HTMLElement>(".screen");
      if (!screen || !screen.offsetParent) { kick(); return; }
      const sr = screen.getBoundingClientRect(), L = sr.left, W = sr.width, Y = scrollY;
      const fx = (x: number) => Math.min(1, Math.max(0, (x - L) / W));
      const list = screen.querySelector(".fzf-list ul")?.getBoundingClientRect();
      const colours = new Map<Element, string>();
      const walk = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.nodeValue?.trim()) continue;
        const p = n.parentElement!;
        if (p.closest(".sr-only, .shell .menu")) continue;
        let col = colours.get(p);
        if (!col) { col = getComputedStyle(p).color; colours.set(p, col); }
        const inList = list && p.closest(".fzf-list");
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if (!r.width || (inList && (r.bottom < list.top || r.top > list.bottom))) continue;
          runs.push({ y: r.top + Y + r.height * 0.2, h: r.height * 0.6, x0: fx(r.left), x1: fx(r.right), rgb: col });
        }
      }
      for (const e of screen.querySelectorAll<HTMLElement>("img, video, .art, .pal i, .pv-pal i, .bar-fill, .get-btn, .fzf-preview")) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const run: Run = { y: r.top + Y, h: r.height, x0: fx(r.left), x1: fx(r.right), rgb: getComputedStyle(e).backgroundColor, block: true };
        if (e.classList.contains("art")) run.img = icon;
        else if (e instanceof HTMLImageElement && e.complete) run.img = e;
        else if (e instanceof HTMLVideoElement && e.readyState >= 2) run.img = e;
        else if (run.rgb === "rgba(0, 0, 0, 0)") run.rgb = "rgba(127,127,127,.4)";
        runs.push(run);
      }
      const blks = [...screen.querySelectorAll<HTMLElement>(".blk:not(.live)")].filter((b) => b.offsetParent);
      blks.forEach((b, i) => {
        const r = b.getBoundingClientRect();
        const next = blks[i + 1]?.getBoundingClientRect().top;
        spans.push({
          y0: r.top + Y, y1: (next ?? r.bottom) + Y, err: b.classList.contains("err"),
          title: b.dataset.title || b.querySelector(".cmd")?.textContent || "",
        });
      });
      kick();
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(collect, 180); };

    const size = () => {
      const d = devicePixelRatio || 1, h = H();
      c.width = OPEN * d; c.height = h * d;
      c.style.width = `${OPEN}px`; c.style.height = `${h}px`;
      g.setTransform(d, 0, 0, d, 0, 0);
    };

    const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)},${a})`;

    const draw = () => {
      const h = H(), k = h / docH, ox = OPEN - w, open = w > rest + 0.5 || held;
      const { paper, ink, accent, red, green } = pal;
      g.clearRect(0, 0, OPEN, h);
      el.style.width = `${Math.ceil(w)}px`;
      // the body: a hairline down the left, the paper behind when open
      if (open) { g.fillStyle = rgba(mix(paper, ink, 0.035), 0.97); g.fillRect(ox, 0, w, h); }
      g.fillStyle = `#${mix(paper, ink, open ? 0.16 : 0.07)}`;
      g.fillRect(ox, 0, 1, h);

      const v0 = scrollY, v1 = scrollY + innerHeight;
      if (map) {
        const xl = ox + (open ? 7 : 4), xr = ox + w - (open ? 6 : 3);
        for (const r of runs) {
          const inView = r.y + r.h >= v0 && r.y <= v1;
          g.globalAlpha = open ? (inView ? 0.95 : 0.55) : (inView ? 0.55 : 0.22);
          const x0 = xl + r.x0 * (xr - xl), x1 = Math.max(xl + r.x1 * (xr - xl), x0 + 1), y = r.y * k;
          if (r.img) {
            try { g.drawImage(r.img, x0, y, x1 - x0, Math.max(1, r.h * k)); } catch {}
          } else {
            g.fillStyle = r.rgb;
            g.fillRect(x0, y, x1 - x0, r.block ? Math.max(1, r.h * k) : Math.min(2.5, Math.max(0.7, r.h * k)));
          }
        }
        g.globalAlpha = 1;
      }
      // command spans: a status stripe down the left edge; marks at the prompts
      for (const s of spans) {
        g.fillStyle = rgba(s.err ? red : green, s.err ? 0.9 : open ? 0.55 : 0.35);
        g.fillRect(ox + 1, s.y0 * k, 2, Math.max(1, (s.y1 - s.y0) * k));
        if (open) { g.fillStyle = `#${mix(paper, ink, 0.22)}`; g.fillRect(ox + 3, s.y0 * k, w - 4, 1); }
        if (s.err) { g.fillStyle = `#${red}`; g.fillRect(ox + 1, s.y0 * k, open ? 6 : 4, 2); }
      }
      // the viewport: an accent frame with a grip, corner ticks when open;
      // open, the page outside it is shaded
      const vy = scrollY * k, vhTrue = innerHeight * k, vh = Math.max(vhTrue, open ? 18 : 12);
      const scrolled = scrollY + innerHeight < docH - 2;
      if (open || scrolled) {
        const fy = Math.min(Math.max(vy + (vhTrue - vh) / 2, 0), Math.max(h - vh, 0));
        if (open) {
          g.fillStyle = rgba(paper, 0.38);
          g.fillRect(ox + 1, 0, w - 1, fy);
          g.fillRect(ox + 1, fy + vh, w - 1, Math.max(h - fy - vh, 0));
        }
        g.fillStyle = rgba(accent, open ? 0.14 : 0.18);
        g.fillRect(ox + 1, fy, w - 2, vh);
        const bw = open ? 1.5 : 1;
        g.strokeStyle = rgba(accent, held ? 1 : open ? 0.9 : 0.75);
        g.lineWidth = bw;
        g.strokeRect(ox + 1 + bw / 2, fy + bw / 2, w - 2 - bw, vh - bw);
        g.fillStyle = `#${accent}`;
        g.fillRect(ox + 1, fy, open ? 3 : 2, vh);
        if (open) for (const cx of [ox + 1, ox + w - 7]) for (const cy of [fy - 1, fy + vh - 1]) g.fillRect(cx, cy, 6, 2);
      }
    };

    const tick = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      last = t;
      const target = want || held ? OPEN : rest;
      w = still ? target : w + (target - w) * (1 - Math.exp(-dt * 22));
      if (Math.abs(target - w) < 0.3) w = target;
      if (goal !== null) {   // a jump: a critically damped glide, ~100 ms
        const y = still ? goal : scrollY + (goal - scrollY) * (1 - Math.exp(-dt * 22));
        const done = Math.abs(goal - y) < 0.5;
        window.scrollTo({ top: done ? goal : y, behavior: "instant" as ScrollBehavior });
        if (done) goal = null;
      }
      draw();
      raf = w !== target || goal !== null ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }

    // where a press at strip-y puts the page: that point in the middle of the view
    const posAt = (y: number) => {
      const k = H() / docH;
      return Math.min(Math.max(y / k - innerHeight / 2, 0), Math.max(0, docH - innerHeight));
    };
    const peek = () => {
      const k = H() / docH, y = hoverY / k;
      const s = hoverY >= 0 ? spans.filter((x) => x.y0 <= y + 2).pop() : undefined;
      tp.textContent = s?.title ? `❯ ${s.title}` : "";
      tp.style.opacity = s?.title && !held ? "1" : "0";
      tp.style.transform = `translateY(${hoverY - 11}px)`;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const b = el.getBoundingClientRect();   // the strip's right edge is the window's
      const inside = e.clientY >= b.top && e.clientY <= b.bottom && e.clientX <= b.right + 2;
      const adjacent = inside && e.clientX > b.right - (want ? OPEN + 8 : rest + 4);
      const over = adjacent && e.clientX > b.right - Math.max(w, rest);
      hoverY = over || held ? e.clientY - b.top : -1;
      if (adjacent !== want) { want = adjacent; kick(); }
      peek();
    };
    const onLeave = () => { if (!held) { want = false; hoverY = -1; peek(); kick(); } };
    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      held = true; want = true;
      goal = posAt(e.clientY - top());
      kick();
    };
    const onDrag = (e: PointerEvent) => {
      if (!held) return;
      goal = null;   // a drag follows the pointer exactly
      hoverY = e.clientY - top();
      window.scrollTo({ top: posAt(hoverY), behavior: "instant" as ScrollBehavior });
      peek();
    };
    const onUp = (e: PointerEvent) => {
      held = false;
      if (e.pointerType === "touch") want = false;
      kick();
    };
    const onScroll = () => kick();
    const onResize = () => { size(); soon(); };
    const onToggle = () => {
      map = !map;
      try { localStorage.setItem("hand.mm", map ? "on" : "off"); } catch {}
      kick();
    };

    size();
    collect();
    icon.onload = soon;
    document.fonts?.ready.then(soon);
    const mo = new MutationObserver((rs) => { if (rs.some((r) => !(r.target as Element).classList?.contains("caret"))) soon(); });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    const unsub = subscribe(soon);
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onDrag);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    addEventListener("load", soon);
    addEventListener("hand:minimap", onToggle);
    return () => {
      mo.disconnect(); unsub(); clearTimeout(timer); cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      removeEventListener("scroll", onScroll); removeEventListener("resize", onResize);
      removeEventListener("load", soon); removeEventListener("hand:minimap", onToggle);
    };
  }, [path]);

  return (
    <aside className="sb" aria-hidden="true">
      <div ref={box} className="sb-in">
        <canvas ref={cv} />
        <div ref={tip} className="sb-tip" />
      </div>
    </aside>
  );
}
