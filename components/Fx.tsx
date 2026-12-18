"use client";

// The canvas the cursor effects draw on (lib/fx.ts), over everything and
// never in the way. It only runs frames while particles are alive. The Konami
// code sets off fireworks, because a terminal site has to have one.

import { useEffect, useRef } from "react";
import { celebrate, draw, onWake, restoreEffect, step } from "@/lib/fx";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

export function Fx() {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    restoreEffect();
    const c = cv.current!;
    const g = c.getContext("2d")!;
    let raf = 0, last = 0;
    const size = () => {
      const d = devicePixelRatio || 1;
      c.width = innerWidth * d; c.height = innerHeight * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    const frame = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      last = t;
      const alive = step(dt);
      g.clearRect(0, 0, innerWidth, innerHeight);
      draw(g);
      raf = alive ? requestAnimationFrame(frame) : 0;
      if (!alive) last = 0;
    };
    onWake(() => { if (!raf) raf = requestAnimationFrame(frame); });
    size();
    addEventListener("resize", size);

    let k = 0;
    const onKey = (e: KeyboardEvent) => {
      k = e.key === KONAMI[k] || e.key.toLowerCase() === KONAMI[k] ? k + 1 : e.key === KONAMI[0] ? 1 : 0;
      if (k === KONAMI.length) {
        k = 0;
        for (let i = 0; i < 3; i++) celebrate(innerWidth * (0.3 + 0.2 * i), innerHeight * 0.45, 9, 20);
      }
    };
    addEventListener("keydown", onKey);
    return () => { removeEventListener("resize", size); removeEventListener("keydown", onKey); onWake(null); cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={cv} className="fx" aria-hidden="true" />;
}
