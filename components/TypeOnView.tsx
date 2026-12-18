"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Types out each block's command as it scrolls into view (CSS does the typing). */
export function TypeOnView() {
  const path = usePathname();
  useEffect(() => {
    const stamp = (el: Element) => {
      const t = el.querySelector(".rp-t");
      if (t && !t.textContent) t.textContent = new Date().toLocaleTimeString([], { hour12: false });
    };
    document.querySelectorAll(".blk.now").forEach(stamp);
    const els = document.querySelectorAll<HTMLElement>(".blk:not(.now):not(.go)");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => { e.classList.add("go"); stamp(e); }); return; }
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("go"); stamp(e.target); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((e) => {
      // anything already above the fold when we land (a #link) shows at once
      if (e.getBoundingClientRect().bottom < 0) { e.classList.add("go", "instant"); stamp(e); }
      else io.observe(e);
    });
    return () => io.disconnect();
  }, [path]);
  return null;
}
