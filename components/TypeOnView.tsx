"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const seen = new Set<string>();

/**
 * Types out each block's command as it scrolls into view (CSS does the
 * typing). The typing is for someone arriving at a block at reading speed;
 * nobody waits for it. A jump (a #link, the minimap, End, a command at the
 * prompt), a fast flick, a page already seen and a tab switched to all show
 * what is there at once, as a terminal's scrollback does.
 */
export function TypeOnView() {
  const path = usePathname();
  const at = useRef<{ path: string; again: boolean; switched: boolean; same: boolean } | null>(null);

  useBeforePaint(() => {
    const stamp = (el: Element) => {
      const t = el.querySelector(".rp-t");
      if (t && !t.textContent) t.textContent = new Date().toLocaleTimeString([], { hour12: false });
    };
    const show = (el: Element, instant: boolean) => {
      el.classList.add("go");
      if (instant) el.classList.add("instant");
      stamp(el);
    };
    // (a ref, so an effect run twice for one page decides once)
    const tab = (p: string) => p.split("/")[1] ?? "";
    if (at.current?.path !== path) at.current = { path, again: seen.has(path), switched: at.current !== null, same: !!at.current && tab(at.current.path) === tab(path) };
    const { again, switched, same } = at.current;
    seen.add(path);
    // a tab switched to slides in whole; a page within the docs, only the page
    const screen = document.querySelector<HTMLElement>(".screen");
    let slid: ReturnType<typeof setTimeout> | undefined;
    if (switched && screen) {
      screen.classList.remove("tab-in", "page-in");
      void screen.offsetWidth;
      screen.classList.add(same ? "page-in" : "tab-in");
      slid = setTimeout(() => screen.classList.remove("tab-in", "page-in"), 260);
    }

    const all = [...document.querySelectorAll<HTMLElement>(".screen > .blk, .screen > :not(.shell) .blk")];
    const first = all.filter((b) => b.classList.contains("now"));
    let waiting = all.filter((b) => !b.classList.contains("now") && !b.classList.contains("go"));
    if (again || !("IntersectionObserver" in window)) { all.forEach((b) => show(b, true)); return () => clearTimeout(slid); }
    // a tab you switch to is already there; only the first page of a visit types its top
    first.forEach((b) => (switched ? show(b, true) : stamp(b)));

    let fastUntil = 0, lastY = scrollY, lastT = performance.now(), mark = { t: lastT, y: lastY }, raf = 0;
    let from = lastY, flung = false;   // this gesture: where it began, and whether it has been fast
    const io = new IntersectionObserver((es) => {
      const fast = performance.now() < fastUntil;
      for (const e of es) {
        if (!e.isIntersecting) continue;
        show(e.target, fast);
        io.unobserve(e.target);
        waiting = waiting.filter((b) => b !== e.target);
      }
    }, { rootMargin: "0px 0px 10% 0px" });
    // whatever is above the window is scrollback: it has already happened
    const sweep = () => {
      raf = 0;
      waiting = waiting.filter((b) => {
        if (b.getBoundingClientRect().bottom >= 0) return true;
        show(b, true);
        io.unobserve(b);
        return false;
      });
    };
    const onScroll = () => {
      const t = performance.now(), y = scrollY;
      if (Math.abs(y - lastY) > innerHeight * 0.5) fastUntil = t + 320;          // a jump
      if (t - lastT > 150) { mark = { t, y: lastY }; from = lastY; flung = false; }   // a new gesture
      else if (t - mark.t >= 60) {
        if (Math.abs(y - mark.y) / (t - mark.t) > 3) { fastUntil = t + 320; flung = true; }   // a flick, a glide: over 3000 px/s
        mark = { t, y };
      }
      // one that has crossed screens of the page is going somewhere: it is fast to its end, slowing or not
      if (flung && Math.abs(y - from) > innerHeight * 2) fastUntil = t + 320;
      lastY = y; lastT = t;
      if (!raf) raf = requestAnimationFrame(sweep);
    };
    sweep();
    waiting.forEach((b) => io.observe(b));
    addEventListener("scroll", onScroll, { passive: true });
    return () => { clearTimeout(slid); io.disconnect(); cancelAnimationFrame(raf); removeEventListener("scroll", onScroll); };
  }, [path]);
  return null;
}
