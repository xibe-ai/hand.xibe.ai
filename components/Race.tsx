"use client";

// vtebench's geometric mean as a race. Every terminal runs at its own speed
// (1 / its geomean) and the race stops the moment hand crosses the line, so
// where each bar ends is exactly how far that terminal got: hand's geomean
// over its own. It starts when it scrolls into view.

import { useEffect, useRef, useState } from "react";

const RUN_MS = 1400;

export function Race({ order }: { order: { name: string; g: number }[] }) {
  const handG = order.find((o) => o.name === "hand")!.g;
  const [phase, setPhase] = useState<"idle" | "go" | "done">("idle");
  const [ms, setMs] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);

  const start = () => {
    cancelAnimationFrame(timer.current);
    setPhase("idle");
    setMs(0);
    // two frames: let the bars reset to zero before they run
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setPhase("go");
      const t0 = performance.now();
      const tick = () => {
        const t = performance.now() - t0;
        setMs(Math.min(t, RUN_MS));
        if (t < RUN_MS) timer.current = requestAnimationFrame(tick);
        else setPhase("done");
      };
      timer.current = requestAnimationFrame(tick);
    }));
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase("done"); return; }
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { io.disconnect(); start(); } },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cls = `bars race${phase !== "idle" ? " go" : ""}${phase === "done" ? " done" : ""}`;
  return (
    <>
      <div className="race-head">
        <span className="race-clock" aria-hidden="true">
          {phase === "done" ? "hand crossed the line; everyone else stopped where they were" : phase === "go" ? `racing… hand ${Math.round((ms / RUN_MS) * 100)}% of the way` : "on your marks"}
        </span>
        <button className="race-go" onClick={start}>↻ race again</button>
      </div>
      <div
        ref={box}
        className={cls}
        role="table"
        aria-label="vtebench, every workload, against the fastest terminal at each"
        style={{ "--dur": `${RUN_MS}ms` } as React.CSSProperties}
      >
        {order.map((o) => (
          <div key={o.name} className={`bar${o.name === "hand" ? " is-hand" : ""}`} role="row">
            <span className="bar-name" role="cell">{o.name}</span>
            <span className="bar-track" role="cell">
              <span className="bar-fill" style={{ "--w": `${Math.max((handG / o.g) * 100, 1.2)}%` } as React.CSSProperties} />
            </span>
            <span className="bar-v" role="cell">{o.g.toFixed(2)}×</span>
          </div>
        ))}
      </div>
    </>
  );
}
