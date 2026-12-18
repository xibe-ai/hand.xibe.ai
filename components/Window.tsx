"use client";

// The window's three buttons do what they say. Minimize sends hand to a dock
// at the bottom of the desktop, maximize fills the screen (or double-click
// the empty tab bar), close (or `exit` at the prompt) leaves the desktop
// with hand's icon on it. Click it, or press any key, and hand opens again.

import { useCallback, useEffect, useRef, useState } from "react";

type Mode = "open" | "min" | "closed";
const ask = (detail: string) => dispatchEvent(new CustomEvent("hand:win", { detail }));

export function WinButtons() {
  // maximized is the default; the button shows what it will do
  const [max, setMax] = useState(true);
  useEffect(() => {
    const sync = () => setMax(document.documentElement.classList.contains("win-max"));
    sync();
    addEventListener("hand:winsize", sync);
    return () => removeEventListener("hand:winsize", sync);
  }, []);
  return (
    <span className="ctl">
      <button type="button" onClick={() => ask("min")} title="minimize" aria-label="minimize the window">–</button>
      <button type="button" onClick={() => ask("max")} title={max ? "restore" : "maximize"} aria-label={max ? "restore the window" : "maximize the window"}>
        {max ? "❐" : "□"}
      </button>
      <button type="button" className="ctl-x" onClick={() => ask("close")} title="close" aria-label="close the window">×</button>
    </span>
  );
}

export function TabsFill() {
  return <span className="tabs-fill" onDoubleClick={() => ask("max")} />;
}

const cls = (add: string[], remove: string[] = []) => {
  const b = document.body.classList;
  remove.forEach((c) => b.remove(c));
  add.forEach((c) => b.add(c));
};

// play the window's animation, then run `then` (at once with reduced motion)
const animate = (name: string, then: () => void) => {
  const win = document.querySelector<HTMLElement>(".win");
  if (!win || matchMedia("(prefers-reduced-motion: reduce)").matches) { then(); return; }
  cls([name]);
  const done = (e: AnimationEvent) => {
    if (e.target !== win) return;
    win.removeEventListener("animationend", done);
    cls([], [name]);
    then();
  };
  win.addEventListener("animationend", done);
};

export function WinState() {
  const [mode, setMode] = useState<Mode>("open");
  const now = useRef<Mode | "busy">("open");

  const open = useCallback(() => {
    if (now.current !== "min" && now.current !== "closed") return;
    now.current = "open";
    setMode("open");
    cls([], ["win-min", "win-closed"]);
    animate("win-in", () => {});
  }, []);

  useEffect(() => {
    const on = (e: Event) => {
      const what = (e as CustomEvent<string>).detail;
      if (what === "max") {
        const on = document.documentElement.classList.toggle("win-max");
        try { localStorage.setItem("hand.win", on ? "max" : "restored"); } catch {}
        dispatchEvent(new Event("hand:winsize"));
        dispatchEvent(new Event("resize"));
        return;
      }
      if (what === "open") { open(); return; }
      if (now.current !== "open") return;
      const to: Mode = what === "min" ? "min" : "closed";
      now.current = "busy";
      animate(to === "min" ? "win-out-min" : "win-out-close", () => {
        cls([to === "min" ? "win-min" : "win-closed"]);
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        now.current = to;
        setMode(to);
      });
    };
    addEventListener("hand:win", on);
    return () => removeEventListener("hand:win", on);
  }, [open]);

  useEffect(() => {
    if (mode === "open") return;
    const k = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key !== "Tab") open(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [mode, open]);

  if (mode === "closed") {
    return (
      <div className="desk-top">
        <button type="button" className="desk-icon" onClick={open} autoFocus>
          <img src="/icon.png" alt="" width={72} height={72} />
          <span>hand</span>
        </button>
        <p className="desk-hint">
          <span className="faint">[process exited 0]</span> hand is closed. Click it, or press any key, to open it again.
        </p>
      </div>
    );
  }
  if (mode === "min") {
    return (
      <>
        <p className="desk-hint desk-hint-mid">hand is minimized to the dock. Click it, or press any key.</p>
        <nav className="dock" aria-label="dock">
          <button type="button" className="dock-app" onClick={open} title="hand" autoFocus>
            <img src="/icon.png" alt="hand" width={48} height={48} />
            <i />
          </button>
        </nav>
      </>
    );
  }
  return null;
}
