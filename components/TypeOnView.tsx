"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Types out each block's command as it scrolls into view (CSS does the typing). */
export function TypeOnView() {
  const path = usePathname();
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".blk:not(.now):not(.go)");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("go")); return; }
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("go"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((e) => {
      // anything already above the fold when we land (a #link) shows at once
      if (e.getBoundingClientRect().bottom < 0) e.classList.add("go", "instant");
      else io.observe(e);
    });
    return () => io.disconnect();
  }, [path]);
  return null;
}
