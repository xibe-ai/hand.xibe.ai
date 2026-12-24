"use client";

// The prompt at the end of the session. It's a real (small) shell: type, Tab
// completes, ↑ ↓ walk the history, Ctrl+L / `clear` clears the screen. Any
// key typed anywhere on the page lands here, as it would in a terminal, and
// anything marked data-run on the page runs when clicked. The cursor is
// hand's: a block that glides to its cell (the glide's own constant) and sets
// off the effect you picked as you type.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { track } from "@/components/Analytics";
import { findDocs } from "@/components/DocsFind";
import { EFFECTS, emit, getEffect, onEffect, setEffect, type Effect } from "@/lib/fx";
import type { Scheme } from "@/lib/site";
import { findScheme, LOOKS, loadSchemes, resetSession, setLook, setScheme, subscribe, type LookName } from "@/lib/theme";

type Fail = { fail: React.ReactNode; code?: number };
type Entry = { cmd: string; out: React.ReactNode; code: number; at: string };
const fail = (node: React.ReactNode, code = 1): Fail => ({ fail: node, code });
const isFail = (x: unknown): x is Fail => !!x && typeof x === "object" && "fail" in (x as object);
const now = () => new Date().toLocaleTimeString([], { hour12: false });

const cow = (say: string) => {
  const t = say || "moo. try: colo random";
  const line = "─".repeat(t.length + 2);
  return `╭${line}╮\n│ ${t} │\n╰${line}╯\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||`;
};
const TRAIN = `      ====        ________                ___________
  _D _|  |_______/        \\__I_I_____===__|_________|
   |(_)---  |   H\\________/ |   |        =|___ ___|   handterm.org express
   /     |  |   H  |  |     |   |         ||_| |_||
  |      |  |   H  |__--------------------| [___] |
  | ________|___H__/__|_____/[][]~\\_______|       |
  |/ |   |-----------I_____I [][] []  D   |=======|__
__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__
 |/-=|___|=    ||    ||    ||    |_____/~\\___/
  \\_/      \\O=====O=====O=====O_/      \\_/`;

const FILES = ["README.md", "docs/", "hand.vibe", "benchmarks.md", "screenshots/", "features/", "changelog/"];
const DIRS: Record<string, string> = { "~": "/", "~/hand": "/", "/": "/", "..": "/", docs: "/docs/", benchmarks: "/benchmarks/", vtebench: "/benchmarks/", changelog: "/releases/", releases: "/releases/" };
const JUMPS: Record<string, string> = {
  handfetch: "fetch", neofetch: "fetch", fastfetch: "fetch", uname: "get", mpv: "demo", demo: "demo",
  vtebench: "speed", bench: "speed", speed: "speed", fzf: "schemes", schemes: "schemes", tree: "features",
  features: "features", icat: "shots", kitten: "shots", screenshots: "shots", download: "download", install: "download", gh: "download",
  links: "links",
};
const COMMANDS = [
  "help", "docs", "man", "rg", "clear", "reset", "colo", "look", "ls", "cat", "cd", "pwd", "whoami", "uname", "date", "echo", "history",
  "handfetch", "vtebench", "fzf", "tree", "kitten", "mpv", "gh", "download", "benchmarks", "changelog", "curl", "version", "exit",
  "effect", "hints", "minimap", "cowsay", "sl",
];

const Help = ({ count }: { count: number }) => (
  <div className="cols">
    <span className="f2">man</span><span>{"{page}"} <span className="faint">read a page of the docs: man ssh; Tab completes. docs lists them</span></span>
    <span className="f2">rg</span><span>{"{words}"} <span className="faint">or <kbd>/</kbd>: search every doc</span></span>
    <span className="f2">colo</span><span>{"{name|random|default}"} <span className="faint">wear any of hand&apos;s {count} schemes; Tab completes</span></span>
    <span className="f2">look</span><span>{"{solid|glass|frosted|clear}"} <span className="faint">the window, with hand&apos;s numbers</span></span>
    <span className="f2">effect</span><span>{"{" + EFFECTS.join("|") + "}"} <span className="faint">a show at the cursor as you type</span></span>
    <span className="f2">hints</span><span>or <kbd>ctrl+shift+space</kbd> <span className="faint">label every link; type one to open it</span></span>
    <span className="f2">minimap</span><span className="faint">the scrollbar&apos;s map of the page, on or off</span>
    <span className="f2">handfetch</span><span className="faint">about hand</span>
    <span className="f2">vtebench</span><span className="faint">the numbers</span>
    <span className="f2">fzf</span><span className="faint">browse the schemes</span>
    <span className="f2">tree</span><span className="faint">what it does</span>
    <span className="f2">gh</span><span className="faint">downloads</span>
    <span className="f2">cd</span><span>docs · benchmarks · changelog · ~</span>
    <span className="f2">ls cat pwd date</span><span className="faint">the usual</span>
    <span className="f2">curl</span><span className="faint">this page, for your terminal</span>
    <span className="f2">clear</span><span className="faint">or Ctrl+L; reset brings it back</span>
    <span className="f2">exit</span><span className="faint">close the window (it opens again)</span>
    <span className="f2"><kbd>alt+↑</kbd> <kbd>alt+↓</kbd></span><span className="faint">jump prompt to prompt, as hand does; <kbd>esc</kbd> here goes back to where you were reading</span>
  </div>
);

// a first few things to run, for whoever has not met the prompt yet
const TRY = ["help", "colo random", "effect fireworks", "hints", "man ssh", "rg tabs", "vtebench", "download"];

export function Shell({ def, version, date, docs, count }: { def: Scheme; version: string; date: string; docs: [string, string][]; count: number }) {
  const [log, setLog] = useState<Entry[]>([]);
  const [line, setLine] = useState("");
  const [menu, setMenu] = useState<{ base: string; items: string[] } | null>(null);
  const [cur, setCur] = useState<{ scheme: Scheme | null; look: LookName }>({ scheme: def, look: "glass" });
  const [fx, setFx] = useState<Effect>(getEffect());
  const [focus, setFocus] = useState(false);
  const [away, setAway] = useState(false);   // a key brought you down here from somewhere up the page
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);
  const from = useRef<number | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  // down to the prompt. The page can grow while it glides past (a race
  // starts, pictures arrive), so look again when it has stopped.
  const toPrompt = useCallback(() => {
    const el = box.current;
    if (!el) return;
    el.scrollIntoView({ block: "end", behavior: "smooth" });
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const off = el.getBoundingClientRect().bottom - innerHeight;
      if (off > 2 && off < 400) el.scrollIntoView({ block: "end", behavior: "smooth" });
    }, 650);
  }, []);
  useEffect(() => () => clearTimeout(settle.current), []);
  const hist = useRef<string[]>([]);
  const at = useRef(-1);
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const typed = useRef(false);
  const glide = useRef({ x: 0, to: 0, t: 0, raf: 0, idle: 0 as unknown as ReturnType<typeof setTimeout> });
  const router = useRouter();

  useEffect(() => subscribe((s) => setCur({ scheme: s.scheme, look: s.look })), []);
  useEffect(() => onEffect(setFx), []);

  // hand's glide: x += (to - x) * (1 - e^(-26 dt)), in cells
  const place = useCallback((show: boolean, enter = false) => {
    const el = input.current, c = caret.current;
    if (!el || !c) return;
    const cw = c.offsetWidth || 8;
    const to = (el.selectionStart ?? el.value.length) - el.scrollLeft / cw;
    const g = glide.current;
    g.to = to;
    c.classList.remove("blink");
    clearTimeout(g.idle);
    g.idle = setTimeout(() => c.classList.add("blink"), 530);
    if (!g.raf) {
      g.t = performance.now();
      const tick = (t: number) => {
        const dt = Math.min(0.05, (t - g.t) / 1000);
        g.t = t;
        g.x += (g.to - g.x) * (1 - Math.exp(-dt * 26));
        if (Math.abs(g.to - g.x) < 0.01) g.x = g.to;
        c.style.transform = `translateX(${g.x * 100}%)`;
        g.raf = g.x === g.to ? 0 : requestAnimationFrame(tick);
      };
      g.raf = requestAnimationFrame(tick);
    }
    if (show) {
      const r = el.getBoundingClientRect();
      emit(r.left + (to + 0.5) * cw, r.top + r.height / 2, cw, r.height, enter);
    }
  }, []);

  useLayoutEffect(() => { place(typed.current); typed.current = false; }, [line, place]);

  // a command that takes you somewhere: the shell mustn't scroll you back
  const moved = useRef(false);
  const jump = useCallback((id: string) => {
    moved.current = true;
    const el = document.getElementById(id);
    if (!el) { router.push(`/#${id}`); return true; }
    el.classList.add("go", "instant");
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    return true;
  }, [router]);
  const go = useCallback((to: string) => { moved.current = true; router.push(to); }, [router]);

  const exec = useCallback(async (raw: string): Promise<React.ReactNode | Fail> => {
    // a page of the docs by its path, its name, its title or the start of one
    const doc = (name: string) => {
      const n = name.toLowerCase().replace(/^\.?\/?(docs\/|readme\.md#)/, "").replace(/\.md$|\/$/g, "");
      const names = ([slug, title]: [string, string]) => [slug, slug.split("/").pop()!, title.toLowerCase()];
      return n && (docs.find((d) => names(d).includes(n)) ?? docs.find((d) => names(d).some((x) => x.startsWith(n))));
    };
    const text = raw.trim();
    const [c0, ...args] = text.split(/\s+/);
    const arg = args.join(" ");
    const c = c0.toLowerCase();
    if (c) track("shell-command", { cmd: c.slice(0, 32) });   // what visitors type into the page's shell
    switch (c) {
      case "": return null;
      case "man": case "glow": {
        if (!arg) return c === "man" ? <Help count={count} /> : <span className="faint">glow: give it a page (docs)</span>;
        const d = doc(arg);
        if (!d) return fail(<span className="f1">No manual entry for {arg}. <button className="run" data-run={`rg ${arg}`}>rg {arg}</button></span>, 16);
        go(`/docs/${d[0]}/`);
        return null;
      }
      case "docs": go("/docs/"); return null;
      case "rg": case "grep": case "ag": case "search": moved.current = true; findDocs(arg); return null;
      case "help": case "?": return <Help count={count} />;
      case "clear": document.querySelector(".screen")?.classList.add("cleared"); setLog([]); return undefined;
      case "reset": document.querySelector(".screen")?.classList.remove("cleared"); setLog([]); return undefined;
      case "effect": case "fx": {
        const e = EFFECTS.find((x) => arg && x.startsWith(arg.toLowerCase()));
        if (!e) return arg ? fail(<span className="f1">effect: no effect &apos;{arg}&apos;: {EFFECTS.join(" · ")}</span>) : <span>{EFFECTS.map((x) => <span key={x} className={x === fx ? "f2 b" : "faint"}>{x}  </span>)}</span>;
        setEffect(e);
        return <span className="faint">{e === "none" ? "no show" : e === "fireworks" ? "fireworks: sparks as you type, the show on Enter" : `${e}: now type something`}</span>;
      }
      case "hints": moved.current = true; dispatchEvent(new Event("hand:hints")); return null;
      case "minimap": moved.current = true; dispatchEvent(new Event("hand:minimap")); return null;
      case "cowsay": return <pre className="art-pre">{cow(arg)}</pre>;
      case "sl": return <div className="sl" aria-label="a steam locomotive"><pre>{TRAIN}</pre></div>;
      case "colo": case "colorscheme": case "theme": {
        if (!arg) return <span>{cur.scheme?.[0]} <span className="faint">· colo {"{name}"}, Tab completes {count} of them</span></span>;
        if (arg === "default") { resetSession(def); return <span className="faint">back to {def[0]}, hand&apos;s default</span>; }
        const all = await loadSchemes().catch(() => [] as Scheme[]);
        const s = arg === "random" ? all[Math.floor(Math.random() * all.length)] : findScheme(all, arg);
        if (!s) return fail(<span className="f1">colo: no scheme matches &apos;{arg}&apos;</span>);
        setScheme(s);
        return <span>{s[0]}{s[1] ? <span className="faint"> (light)</span> : null}</span>;
      }
      case "look": {
        const l = LOOKS.find((x) => arg && x.name.startsWith(arg.toLowerCase()));
        if (!l) return <span>{LOOKS.map((x) => <span key={x.name} className={x.name === cur.look ? "f2 b" : "faint"}>{x.name}  </span>)}</span>;
        setLook(l.name);
        return <span className="faint">opacity {l.opacity * 100}% · blur {l.blur} px · sheen {Math.round(l.sheen * 100)}%</span>;
      }
      case "ls": case "ll": case "la":
        if (/^(\.\/)?docs\/?$/.test(arg)) return <span>{docs.map(([s]) => <span key={s}><button className="run" data-run={`man ${s}`}>{s}</button>  </span>)}</span>;
        return <span>{FILES.map((f) => <span key={f} className={f.endsWith("/") ? "f4 b" : ""}>{f}  </span>)}</span>;
      case "cat": case "less": case "bat": {
        if (!arg) return <span className="faint">cat: give it a file (ls)</span>;
        if (/readme/i.test(arg)) { jump("top"); return <span className="faint">↑ at the top</span>; }
        if (/vibe/.test(arg)) { jump("config"); return null; }
        if (/bench/.test(arg)) { go("/benchmarks/"); return null; }
        { const d = doc(arg); if (d) { go(`/docs/${d[0]}/`); return null; } }
        return fail(<span className="f1">cat: {arg}: No such file or directory</span>);
      }
      case "cd": {
        const to = DIRS[(arg || "~").replace(/\/$/, "")];
        if (!to) return fail(<span className="f1">cd: no such file or directory: {arg}</span>);
        go(to);
        return null;
      }
      case "pwd": return "/home/guest/hand";
      case "whoami": return "guest";
      case "hostname": return "handterm.org";
      case "date": return new Date().toString();
      case "echo": return arg;
      case "history": return <div>{[...hist.current].reverse().map((h, i) => <div key={i}><span className="faint">{String(i + 1).padStart(4)}</span>  {h}</div>)}</div>;
      case "version": case "hand": return `hand ${version}${date ? ` (${date})` : ""}`;
      case "benchmarks": go("/benchmarks/"); return null;
      case "changelog": case "releases": go("/releases/"); return null;
      case "curl": case "wget":
        try { await navigator.clipboard.writeText("curl handterm.org"); } catch {}
        return <span>in a terminal: <span className="f2">curl handterm.org</span> <span className="faint">(copied)</span></span>;
      case "sudo": return fail(<span className="f1">guest is not in the sudoers file. This incident will be reported.</span>);
      case "rm": return fail(<span className="f3">hand would have shown you that paste first, flagged. (Also: this is a web page.)</span>);
      case "exit": case "logout": case ":q": case ":wq": case "q":
        dispatchEvent(new CustomEvent("hand:win", { detail: "close" }));
        return <span className="faint">[process exited 0]</span>;
      case "vim": case "nvim": case "emacs": case "nano": case "htop": case "btop":
        return <span>{c}: not on this web page, but it runs beautifully in hand. <button className="run" data-run="gh">gh</button></span>;
    }
    if (JUMPS[c]) {
      jump(JUMPS[c]);
      return <span className="faint">↑ {c}&apos;s output is up the page; took you there. <button className="run" data-run="back">back to the prompt</button></span>;
    }
    if (c === "back") { moved.current = false; return undefined; }
    return fail(<span className="f1">handterm.org: command not found: {c0}</span>, 127);
  }, [count, cur, def, docs, fx, go, jump, version, date]);

  const run = useCallback(async (text: string, stay = false) => {
    if (text.trim()) hist.current = [text, ...hist.current.filter((h) => h !== text)].slice(0, 100);
    at.current = -1;
    moved.current = false;
    setLine("");
    setMenu(null);
    const r = await exec(text);
    if (stay) moved.current = true;
    const entry = isFail(r) ? { cmd: text, out: r.fail, code: r.code ?? 1, at: now() } : r === undefined ? null : { cmd: text, out: r, code: 0, at: now() };
    if (entry) setLog((l) => [...l, entry].slice(-40));
    if (!moved.current) requestAnimationFrame(toPrompt);
    else if (!stay) { input.current?.blur(); from.current = null; setAway(false); }
  }, [exec, toPrompt]);

  // esc: back to where you were reading when a key brought you to the prompt
  const goBack = useCallback(() => {
    const y = from.current;
    from.current = null;
    setAway(false);
    clearTimeout(settle.current);
    if (y !== null) window.scrollTo({ top: y, behavior: "smooth" });
  }, []);

  // Keys typed anywhere go to the prompt; clicks on data-run run.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); void run("clear"); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      const r = box.current?.getBoundingClientRect();
      if (r && r.bottom > innerHeight + 40) { from.current = scrollY; setAway(true); }
      input.current?.focus({ preventScroll: true });
      toPrompt();
    };
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement)?.closest?.<HTMLElement>("[data-run]");
      if (!b) return;
      e.preventDefault();
      // a scheme or a look changes the whole page: it is seen where you are.
      // Anything else answers at the prompt, and remembers where you were.
      const far = (box.current?.getBoundingClientRect().bottom ?? 0) > innerHeight + 40 && !b.closest(".shell");
      const stay = far && /^(colo|colorscheme|theme|look)\s+\S/.test(b.dataset.run!);
      if (far && !stay) { from.current = scrollY; setAway(true); }
      void run(b.dataset.run!, stay);
    };
    addEventListener("keydown", onKey);
    addEventListener("click", onClick);
    return () => { removeEventListener("keydown", onKey); removeEventListener("click", onClick); };
  }, [run, toPrompt]);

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
      else if (/^(man|glow)$/.test(head)) pool = docs.map((d) => d[0]).filter((n) => n.startsWith(q));
      else if (/^(cat|less|bat)$/.test(head)) pool = [...FILES, ...docs.map((d) => `docs/${d[0]}`)].filter((n) => n.toLowerCase().startsWith(q));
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
    if (e.key === "Enter") { e.preventDefault(); place(true, true); void run(line); }
    else if (e.key === "Tab") { e.preventDefault(); void complete(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = hist.current;
      at.current = Math.max(-1, Math.min(h.length - 1, at.current + (e.key === "ArrowUp" ? 1 : -1)));
      setLine(at.current < 0 ? "" : h[at.current]);
    } else if (e.key === "Escape") { setMenu(null); input.current?.blur(); goBack(); }
    else if (e.key === "c" && e.ctrlKey) { e.preventDefault(); setLog((l) => [...l, { cmd: line + "^C", out: null, code: 130, at: now() }]); setLine(""); }
  };

  return (
    <div className="shell" ref={box}>
      {log.map((e, i) => (
        <section key={i} className={`blk go instant${e.code ? " err" : ""}`}>
          <div className="ps1">
            <span className="p-cwd">~/hand</span><span className="p-git"> main</span><span className="p-arrow"> ❯ </span>
            <span className="cmd">{e.cmd}</span>
            <span className="rp" aria-hidden="true">{e.code ? <span className="f1">✗ {e.code}</span> : <span className="f2">✓</span>} {e.at}</span>
          </div>
          {e.out !== null && <div className="out">{e.out}</div>}
        </section>
      ))}
      <label className={`blk live${focus ? " focus" : ""}`}>
        <span className="ps1">
          <span className="p-cwd">~/hand</span><span className="p-git"> main</span><span className="p-arrow"> ❯ </span>
        </span>
        <span className="field">
        <span ref={caret} className="caret blink" aria-hidden="true" />
        <input
          ref={input}
          value={line}
          onChange={(e) => { typed.current = true; setLine(e.target.value); setMenu(null); at.current = -1; }}
          onSelect={() => place(false)}
          onFocus={() => { setFocus(true); place(false); }}
          onBlur={() => setFocus(false)}
          onKeyDown={onKey}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="type a command: help lists them"
          placeholder={touch ? "tap to type, or tap a command below" : "type help, or just start typing"}
        />
        </span>
        {away && (
          <button type="button" className="live-back" onClick={goBack}>
            <span className="fine"><kbd>esc</kbd> back to where you were</span><span className="coarse">↑ back to where you were</span>
          </button>
        )}
      </label>
      {menu && (
        <div className="menu">
          {menu.items.map((m) => <button key={m} className="run" onClick={() => { setLine(menu.base + m); setMenu(null); input.current?.focus(); }}>{m}</button>)}
        </div>
      )}
      {!menu && (
        <p className="try faint">
          try{" "}
          {TRY.map((c) => <button key={c} type="button" className="run" data-run={c}>{c}</button>)}
        </p>
      )}
    </div>
  );
}
