"use client";

// The line a login shell prints first. It remembers your last visit, as
// login(1) does, in localStorage (hand.last); nothing leaves the browser.

import { useEffect, useState } from "react";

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
  return <p className="motd faint" aria-hidden="true">{text}</p>;
}
