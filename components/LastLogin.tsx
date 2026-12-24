"use client";

// The lines a login shell prints first. It remembers your last visit, as
// login(1) does, in localStorage (hand.last); nothing leaves the browser.
// Then the message of the day: that this page takes commands.

import { useEffect, useState } from "react";
import { Run } from "@/components/Block";

const fmt = (d: Date) =>
  d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).replace(/,/g, "");

export function LastLogin() {
  const [text, setText] = useState("\u00a0");
  useEffect(() => {
    let last: string | null = null;
    try { last = localStorage.getItem("hand.last"); localStorage.setItem("hand.last", String(Date.now())); } catch {}
    const tty = `ttys${String(Math.floor(Math.random() * 8)).padStart(3, "0")}`;
    setText(last ? `Last login: ${fmt(new Date(+last))} on ${tty}` : `Welcome to hand. This is your first login, on ${tty}.`);
  }, []);
  return (
    <div className="motd faint">
      <p aria-hidden="true">{text}</p>
      <p>
        This page is a shell.{" "}
        <span className="fine">Type <Run c="help">help</Run> anywhere, <kbd>/</kbd> searches, <kbd>alt+↓</kbd> walks the prompts.</span>
        <span className="coarse">Tap anything dashed and it runs: <Run c="help">help</Run>, <Run c="colo random">colo random</Run>.</span>
      </p>
    </div>
  );
}
