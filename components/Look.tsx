"use client";

// `kitten icat` puts a picture in the terminal; a click shows it whole, over
// the desktop, as a quick look would. ← → walk the page's pictures, esc (or a
// click, or a scroll of the wheel) puts it away. On a phone the picture is as
// tall as the screen and pans sideways, so the text in it can be read.

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const PICS = ".shots img, .md img";
const name = (img: HTMLImageElement) => decodeURIComponent((img.currentSrc || img.src).split(/[?#]/)[0].split("/").pop() || "");

export function Look() {
  const [at, setAt] = useState<{ list: HTMLImageElement[]; i: number } | null>(null);
  const live = useRef(at);
  live.current = at;
  const back = useRef<HTMLElement | null>(null);
  const path = usePathname();

  const close = useCallback(() => { setAt(null); back.current?.focus?.({ preventScroll: true }); }, []);
  useEffect(() => setAt(null), [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const img = (e.target as HTMLElement | null)?.closest?.<HTMLImageElement>(PICS);
      if (!img || img.closest("a, .look") || e.button !== 0 || e.ctrlKey || e.metaKey) return;
      const list = [...document.querySelectorAll<HTMLImageElement>(PICS)].filter((x) => !x.closest("a") && x.offsetParent);
      back.current = document.activeElement as HTMLElement | null;
      setAt({ list, i: Math.max(0, list.indexOf(img)) });
    };
    const onKey = (e: KeyboardEvent) => {
      const a = live.current;
      if (!a) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();   // not a letter for the prompt
      const n = a.list.length;
      if (e.key === "ArrowRight" || e.key === "l" || e.key === " ") setAt({ list: a.list, i: (a.i + 1) % n });
      else if (e.key === "ArrowLeft" || e.key === "h") setAt({ list: a.list, i: (a.i + n - 1) % n });
      else if (e.key === "Escape" || e.key === "Enter" || e.key === "q") close();
    };
    addEventListener("click", onClick);
    addEventListener("keydown", onKey, true);
    return () => { removeEventListener("click", onClick); removeEventListener("keydown", onKey, true); };
  }, [close]);

  useEffect(() => {
    if (!at) return;
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = was; };
  }, [at]);

  if (!at) return null;
  const img = at.list[at.i], n = at.list.length;
  const move = (d: number) => (e: React.MouseEvent) => { e.stopPropagation(); setAt({ list: at.list, i: (at.i + n + d) % n }); };
  return (
    <div className="look" role="dialog" aria-modal="true" aria-label={img.alt || "picture"} onClick={close}>
      <div className="look-pan">
        <img key={img.src} src={img.currentSrc || img.src} alt={img.alt} width={img.naturalWidth || undefined} height={img.naturalHeight || undefined} />
      </div>
      <div className="look-bar" onClick={(e) => e.stopPropagation()}>
        <span><span className="f2">icat</span> {name(img)}</span>
        {img.alt ? <span className="faint hide-sm">{img.alt}</span> : null}
        <span className="look-keys">
          {n > 1 && <><button type="button" onClick={move(-1)} aria-label="previous picture">←</button> {at.i + 1}/{n} <button type="button" onClick={move(1)} aria-label="next picture">→</button></>}
          <button type="button" onClick={close}>esc</button>
        </span>
      </div>
    </div>
  );
}
