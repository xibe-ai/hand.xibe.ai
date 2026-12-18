"use client";

// The prompt at the end of the session. It's a real (small) shell: type, Tab
// completes, ↑ ↓ walk the history, Ctrl+L / `clear` clears the screen. Any
// key typed anywhere on the page lands here, as it would in a terminal, and
// anything marked data-run on the page runs when clicked.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { findScheme, LOOKS, loadSchemes, resetSession, setLook, setScheme, subscribe, type LookName } from "@/lib/theme";

type Entry = { cmd: string; out: React.ReactNode };

const FILES = ["README.md", "hand.vibe", "benchmarks.md", "screenshots/", "features/", "changelog/"];
const DIRS: Record<string, string> = { "~": "/", "~/hand": "/", "/": "/", "..": "/", benchmarks: "/benchmarks/", vtebench: "/benchmarks/", changelog: "/releases/", releases: "/releases/" };
const JUMPS: Record<string, string> = {
  handfetch: "fetch", neofetch: "fetch", fastfetch: "fetch", uname: "get", mpv: "demo", demo: "demo",
  vtebench: "speed", bench: "speed", speed: "speed", fzf: "schemes", schemes: "schemes", tree: "features",
  features: "features", icat: "shots", kitten: "shots", screenshots: "shots", download: "download", install: "download", gh: "download",
  links: "links",
};
const COMMANDS = [
  "help", "clear", "reset", "colo", "look", "ls", "cat", "cd", "pwd", "whoami", "uname", "date", "echo", "history",
  "handfetch", "vtebench", "fzf", "tree", "kitten", "mpv", "gh", "download", "benchmarks", "changelog", "curl", "version", "exit",
];

const Help = () => (
  <div className="cols">
    <span className="f2">colo</span><span>{"{name|random|default}"} <span className="faint">wear any of hand&apos;s 913 schemes; Tab completes</span></span>
    <span className="f2">look</span><span>{"{solid|glass|frosted|clear}"} <span className="faint">the window, with hand&apos;s numbers</span></span>
    <span className="f2">handfetch</span><span className="faint">about hand</span>
    <span className="f2">vtebench</span><span className="faint">the numbers</span>
    <span className="f2">fzf</span><span className="faint">browse the schemes</span>
    <span className="f2">tree</span><span className="faint">what it does</span>
    <span className="f2">gh</span><span className="faint">downloads</span>
    <span className="f2">cd</span><span>benchmarks · changelog · ~</span>
    <span className="f2">ls cat pwd date</span><span className="faint">the usual</span>
    <span className="f2">curl</span><span className="faint">this page, for your terminal</span>
    <span className="f2">clear</span><span className="faint">or Ctrl+L; reset brings it back</span>
  </div>
);

export function Shell({ def, version, date }: { def: Scheme; version: string; date: string }) {
  const [log, setLog] = useState<Entry[]>([]);
  const [line, setLine] = useState("");
  const [menu, setMenu] = useState<{ base: string; items: string[] } | null>(null);
  const [cur, setCur] = useState<{ scheme: Scheme | null; look: LookName }>({ scheme: def, look: "glass" });
  const hist = useRef<string[]>([]);
  const at = useRef(-1);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => subscribe((s) => setCur({ scheme: s.scheme, look: s.look })), []);

  const jump = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return true; }
    router.push(`/#${id}`);
    return true;
  }, [router]);

  const exec = useCallback(async (raw: string): Promise<React.ReactNode> => {
    const text = raw.trim();
    const [c0, ...args] = text.split(/\s+/);
    const arg = args.join(" ");
    const c = c0.toLowerCase();
    switch (c) {
      case "": return null;
      case "help": case "man": case "?": return <Help />;
      case "clear": document.querySelector(".screen")?.classList.add("cleared"); setLog([]); return undefined;
      case "reset": document.querySelector(".screen")?.classList.remove("cleared"); setLog([]); return undefined;
      case "colo": case "colorscheme": case "theme": {
        if (!arg) return <span>{cur.scheme?.[0]} <span className="faint">· colo {"{name}"}, Tab completes 913 of them</span></span>;
        if (arg === "default") { resetSession(def); return <span className="faint">back to {def[0]}, hand&apos;s default</span>; }
        const all = await loadSchemes().catch(() => [] as Scheme[]);
        const s = arg === "random" ? all[Math.floor(Math.random() * all.length)] : findScheme(all, arg);
        if (!s) return <span className="f1">colo: no scheme matches &apos;{arg}&apos;</span>;
        setScheme(s);
        return <span>{s[0]}{s[1] ? <span className="faint"> (light)</span> : null}</span>;
      }
      case "look": {
        const l = LOOKS.find((x) => arg && x.name.startsWith(arg.toLowerCase()));
        if (!l) return <span>{LOOKS.map((x) => <span key={x.name} className={x.name === cur.look ? "f2 b" : "faint"}>{x.name}  </span>)}</span>;
        setLook(l.name);
        return <span className="faint">opacity {l.opacity * 100}% · blur {l.blur} px · sheen {Math.round(l.sheen * 100)}%</span>;
      }
      case "ls": case "ll": case "la": return <span>{FILES.map((f) => <span key={f} className={f.endsWith("/") ? "f4 b" : ""}>{f}  </span>)}</span>;
      case "cat": case "less": case "bat": {
        if (!arg) return <span className="faint">cat: give it a file (ls)</span>;
        if (/readme/i.test(arg)) { jump("top"); return <span className="faint">↑ at the top</span>; }
        if (/vibe/.test(arg)) { jump("config"); return null; }
        if (/bench/.test(arg)) { router.push("/benchmarks/"); return null; }
        return <span className="f1">cat: {arg}: No such file or directory</span>;
      }
      case "cd": {
        const to = DIRS[(arg || "~").replace(/\/$/, "")];
        if (!to) return <span className="f1">cd: no such file or directory: {arg}</span>;
        router.push(to);
        return null;
      }
      case "pwd": return "/home/guest/hand";
      case "whoami": return "guest";
      case "hostname": return "hand.xibe.ai";
      case "date": return new Date().toString();
      case "echo": return arg;
      case "history": return <div>{[...hist.current].reverse().map((h, i) => <div key={i}><span className="faint">{String(i + 1).padStart(4)}</span>  {h}</div>)}</div>;
      case "version": case "hand": return `hand ${version}${date ? ` (${date})` : ""}`;
      case "benchmarks": router.push("/benchmarks/"); return null;
      case "changelog": case "releases": router.push("/releases/"); return null;
      case "curl": case "wget":
        try { await navigator.clipboard.writeText("curl hand.xibe.ai"); } catch {}
        return <span>in a terminal: <span className="f2">curl hand.xibe.ai</span> <span className="faint">(copied)</span></span>;
      case "sudo": return <span className="f1">guest is not in the sudoers file. This incident will be reported.</span>;
      case "rm": return <span className="f3">hand would have shown you that paste first, flagged. (Also: this is a web page.)</span>;
      case "exit": case "logout": case ":q": case ":wq": case "q": return <span className="faint">[process exited 0]: just kidding, close the tab with Ctrl+W</span>;
      case "vim": case "nvim": case "emacs": case "nano": case "htop": case "btop":
        return <span>{c}: not on this web page, but it runs beautifully in hand. <button className="run" data-run="gh">gh</button></span>;
    }
    if (JUMPS[c]) { jump(JUMPS[c]); return null; }
    return <span className="f1">hand.xibe.ai: command not found: {c0}</span>;
  }, [cur, def, jump, router, version, date]);

  const run = useCallback(async (text: string) => {
    if (text.trim()) hist.current = [text, ...hist.current.filter((h) => h !== text)].slice(0, 100);
    at.current = -1;
    setLine("");
    setMenu(null);
    const out = await exec(text);
    if (out !== undefined) setLog((l) => [...l, { cmd: text, out }].slice(-40));
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: "end", behavior: "smooth" }));
  }, [exec]);

  // Keys typed anywhere go to the prompt; clicks on data-run run.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); void run("clear"); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      input.current?.focus({ preventScroll: true });
      box.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    };
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement)?.closest?.<HTMLElement>("[data-run]");
      if (b) { e.preventDefault(); void run(b.dataset.run!); }
    };
    addEventListener("keydown", onKey);
    addEventListener("click", onClick);
    return () => { removeEventListener("keydown", onKey); removeEventListener("click", onClick); };
  }, [run]);

  const complete = async () => {
    const m = line.match(/^(\S*)(\s+)?(.*)$/)!;
    const [, head, sp, rest] = m;
    let pool: string[] = [];
    let base = "";
    if (!sp) pool = COMMANDS.filter((c) => c.startsWith(head.toLowerCase()));
    else {
      base = line.slice(0, line.length - rest.length);
      const q = rest.toLowerCase();
      if (/^colo|^theme/.test(head)) {
        const all = await loadSchemes().catch(() => [] as Scheme[]);
        pool = ["random", "default", ...all.map((s) => s[0])].filter((n) => n.toLowerCase().startsWith(q));
      } else if (head === "look") pool = LOOKS.map((l) => l.name).filter((n) => n.startsWith(q));
      else if (head === "cd") pool = Object.keys(DIRS).filter((n) => n.startsWith(q));
      else if (/^(cat|less|bat)$/.test(head)) pool = FILES.filter((n) => n.toLowerCase().startsWith(q));
    }
    if (!pool.length) return;
    if (pool.length === 1) { setLine(base + pool[0] + (sp ? "" : " ")); setMenu(null); return; }
    // the longest common prefix, then the menu (as zsh does)
    let p = pool[0];
    for (const x of pool) while (!x.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1);
    if (p.length > (sp ? rest : head).length) setLine(base + p);
    setMenu({ base, items: pool.slice(0, 60) });
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); void run(line); }
    else if (e.key === "Tab") { e.preventDefault(); void complete(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = hist.current;
      at.current = Math.max(-1, Math.min(h.length - 1, at.current + (e.key === "ArrowUp" ? 1 : -1)));
      setLine(at.current < 0 ? "" : h[at.current]);
    } else if (e.key === "Escape") { setMenu(null); input.current?.blur(); }
    else if (e.key === "c" && e.ctrlKey) { e.preventDefault(); setLog((l) => [...l, { cmd: line + "^C", out: null }]); setLine(""); }
  };

  return (
    <div className="shell" ref={box}>
      {log.map((e, i) => (
        <section key={i} className="blk go instant">
          <div className="ps1">
            <span className="p-cwd">~/hand</span><span className="p-git"> main</span><span className="p-arrow"> ❯ </span>
            <span className="cmd">{e.cmd}</span>
          </div>
          {e.out !== null && <div className="out">{e.out}</div>}
        </section>
      ))}
      <label className="blk live">
        <span className="ps1">
          <span className="p-cwd">~/hand</span><span className="p-git"> main</span><span className="p-arrow"> ❯ </span>
        </span>
        <input
          ref={input}
          value={line}
          onChange={(e) => { setLine(e.target.value); setMenu(null); at.current = -1; }}
          onKeyDown={onKey}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="type a command: help lists them"
          placeholder="type help, or just start typing"
        />
      </label>
      {menu && (
        <div className="menu">
          {menu.items.map((m) => <button key={m} className="run" onClick={() => { setLine(menu.base + m); setMenu(null); input.current?.focus(); }}>{m}</button>)}
        </div>
      )}
    </div>
  );
}
