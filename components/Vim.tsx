"use client";

// The page as a vim buffer: a modeline along the bottom, j/k/d/u/gg/G to
// move, `:` for a command line with tab completion (every scheme hand ships
// completes after :colorscheme), history on ↑/↓, and a pager for output.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Scheme } from "@/lib/site";
import { applyTheme, emit, loadSchemes, on, savedScheme } from "@/lib/theme";

const LOOK_NAMES = ["solid", "glass", "frosted", "clear"];
const SECTIONS = ["glass", "speed", "features", "only", "download"];
const COMMANDS = [
  "help", "colorscheme", "look", "speed", "glass", "features", "download", "benchmarks", "releases",
  "version", "curl", "source", "ls", "top", "quit", "write",
];

type Out = { lines: string[]; title?: string } | null;

const HELP = [
  "NORMAL MODE",
  "  j  k          scroll              d  u      half a page",
  "  gg  G         top, bottom         :         command line",
  "  ?             this help           Esc       close",
  "",
  "COMMANDS        Tab completes, ↑ ↓ walks the history",
  "  :colo {name}  wear any scheme hand ships; the whole page does too",
  "  :colo random  a random one",
  "  :colo default back to hand's own teal",
  "  :look {name}  solid, glass, frosted or clear",
  "  :speed  :glass  :features  :download     jump there",
  "  :benchmarks  :releases                   open the page",
  "  :ls           sections",
  "  :version      which hand this is",
  "  :curl         this page, for your terminal",
  "  :source       the code, on GitHub",
  "  :q            try it",
];

function editable(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

export function Vim({ version, date }: { version: string; date: string }) {
  const [mode, setMode] = useState<"normal" | "command">("normal");
  const [cmd, setCmd] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [out, setOut] = useState<Out>(null);
  const [scheme, setScheme] = useState<{ s: Scheme; index: number; total: number } | null>(null);
  const [look, setLook] = useState<string | null>(null);
  const [where, setWhere] = useState({ section: "", pos: "Top", cols: 0, rows: 0, path: "/" });
  const [wild, setWild] = useState<{ items: string[]; at: number; base: string } | null>(null);
  const hist = useRef<string[]>([]);
  const histAt = useRef(-1);
  const lastG = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const cell = useRef<HTMLSpanElement>(null);
  const names = useRef<string[]>([]);

  const say = useCallback((text: string, err = false) => {
    setMsg({ text, err });
  }, []);

  // The window tells us its scheme and look.
  useEffect(() => {
    const saved = savedScheme();
    if (saved) setScheme((cur) => cur ?? { s: saved, index: 0, total: 0 });
  }, []);
  useEffect(
    () =>
      on((e) => {
        if (e.type === "scheme") setScheme({ s: e.scheme, index: e.index, total: e.total });
        else if (e.type === "look") setLook(e.look);
      }),
    [],
  );

  // Where we are: section, Top/Bot/NN%, and the viewport in cells.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const h = document.documentElement;
      const max = h.scrollHeight - innerHeight;
      const y = scrollY;
      const pos = max <= 0 ? "All" : y <= 2 ? "Top" : y >= max - 2 ? "Bot" : `${Math.round((y / max) * 100)}%`;
      let section = "";
      for (const id of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.4) section = id;
      }
      const r = cell.current?.getBoundingClientRect();
      const cw = r && r.width ? r.width / 10 : 8.4, lh = r && r.height ? r.height : 20;
      setWhere({ section, pos, cols: Math.floor(innerWidth / cw), rows: Math.floor(innerHeight / lh), path: location.pathname });
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    document.fonts?.ready.then(kick);
    return () => { removeEventListener("scroll", kick); removeEventListener("resize", kick); cancelAnimationFrame(raf); };
  }, []);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) { el.scrollIntoView({ behavior: "smooth" }); history.replaceState(null, "", `#${id}`); return true; }
    location.href = `/#${id}`;
    return true;
  }, []);

  const run = useCallback(
    async (line: string) => {
      const text = line.trim();
      if (!text) return;
      hist.current = [text, ...hist.current.filter((h) => h !== text)].slice(0, 50);
      const [head, ...rest] = text.split(/\s+/);
      const arg = rest.join(" ");
      const is = (full: string, min: number) => head.length >= min && full.startsWith(head);

      if (/^(q|q!|qa|qa!|wq|x|quit)$/.test(head)) return say("E37: this is a website, it doesn't quit. Ctrl+W closes the tab.", true);
      if (is("write", 1) && head !== "wq") return say("E45: 'readonly' option is set: the site is built from 1ay1/hand. Try :source", true);
      if (is("help", 1) || head === "?") return setOut({ title: "help", lines: HELP });
      if (/^\$$/.test(head) || head === "G") { scrollTo({ top: document.documentElement.scrollHeight }); return; }
      if (/^[01]$/.test(head) || is("top", 3)) { scrollTo({ top: 0 }); return; }
      if (is("colorscheme", 4)) {
        if (!arg) return say(scheme ? `${scheme.s[0]}${scheme.total ? `  (${scheme.index + 1} of ${scheme.total})` : ""}` : "default");
        const home = !!document.getElementById("glass");
        if (arg === "default") {
          if (home) emit({ type: "set-scheme", name: arg });
          else { applyTheme(null); setScheme(null); }
          return say("back to hand's own teal");
        }
        const all = await loadSchemes().catch(() => [] as Scheme[]);
        const q = arg.toLowerCase();
        const hit =
          arg === "random" ? all[Math.floor(Math.random() * all.length)] :
          all.find((s) => s[0].toLowerCase() === q) ??
          all.find((s) => s[0].toLowerCase().startsWith(q)) ??
          all.find((s) => s[0].toLowerCase().includes(q));
        if (!hit) return say(`E185: Cannot find color scheme '${arg}'`, true);
        // On the home page the window takes it (and dresses the page);
        // anywhere else the page takes it directly.
        if (home) emit({ type: "set-scheme", name: hit[0] });
        else { applyTheme(hit); setScheme({ s: hit, index: all.indexOf(hit), total: all.length }); }
        return say(`colorscheme ${hit[0]}`);
      }
      if (is("look", 2)) {
        const l = LOOK_NAMES.find((n) => n.startsWith(arg.toLowerCase()) && arg);
        if (!l) return say(`E474: Invalid argument: look is one of ${LOOK_NAMES.join(", ")}`, true);
        emit({ type: "set-look", look: l });
        if (document.getElementById("glass")) go("glass");
        return;
      }
      if (is("benchmarks", 5)) { location.href = "/benchmarks/"; return; }
      if (is("releases", 3)) { location.href = "/releases/"; return; }
      if (is("speed", 2) || is("bench", 5)) return void go("speed");
      if (is("glass", 2)) return void go("glass");
      if (is("features", 2)) return void go("features");
      if (is("download", 2) || head === "dl") return void go("download");
      if (is("version", 3)) return say(`hand ${version}${date ? `, released ${date}` : ""}. MIT.`);
      if (is("curl", 2)) {
        try { await navigator.clipboard.writeText("curl hand.xibe.ai"); } catch {}
        return say("copied `curl hand.xibe.ai`: this page, in your terminal");
      }
      if (is("source", 2) || head === "github" || head === "gh") { open("https://github.com/1ay1/hand", "_blank", "noopener"); return; }
      if (is("ls", 2) || head === "buffers" || head === "files") {
        const lines = ["", ...SECTIONS].map((id, i) => {
          const cur = id === where.section ? "%a" : "  ";
          return `${String(i + 1).padStart(3)} ${cur}  "${id ? `#${id}` : "/"}"`;
        });
        return setOut({ title: ":ls", lines });
      }
      return say(`E492: Not an editor command: ${text}`, true);
    },
    [say, scheme, go, version, date, where.section],
  );

  const openCmd = useCallback(() => {
    setMode("command");
    setCmd("");
    setWild(null);
    setMsg(null);
    histAt.current = -1;
    requestAnimationFrame(() => input.current?.focus());
  }, []);
  const close = useCallback(() => { setMode("normal"); setWild(null); input.current?.blur(); }, []);

  // Normal-mode keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
      if (out) {
        if (["Escape", "Enter", "q", " "].includes(e.key) || e.key.length === 1) { e.preventDefault(); setOut(null); }
        return;
      }
      if (mode !== "normal") return;
      const k = e.key;
      const by = (dy: number) => { e.preventDefault(); scrollBy({ top: dy, behavior: "instant" as ScrollBehavior }); };
      if (k === ":") { e.preventDefault(); openCmd(); }
      else if (k === "?") { e.preventDefault(); setOut({ title: "help", lines: HELP }); }
      else if (k === "j") by(72);
      else if (k === "k") by(-72);
      else if (k === "d") by(innerHeight / 2);
      else if (k === "u") by(-innerHeight / 2);
      else if (k === "G") { e.preventDefault(); scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }); }
      else if (k === "g") {
        const now = performance.now();
        if (now - lastG.current < 600) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); lastG.current = 0; }
        else lastG.current = now;
      } else if (k === "Escape") setMsg(null);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [mode, out, openCmd]);

  // A message fades after a while, as vim's would scroll away.
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.err ? 6000 : 4500);
    return () => clearTimeout(t);
  }, [msg]);

  const candidates = useCallback(async (line: string): Promise<{ base: string; items: string[] }> => {
    const m = line.match(/^(\s*)(\S*)(\s+)?(.*)$/)!;
    const [, , head, sp, arg] = m;
    if (!sp) return { base: "", items: COMMANDS.filter((c) => c.startsWith(head)) };
    const base = line.slice(0, line.length - arg.length);
    if ("colorscheme".startsWith(head) && head.length >= 4) {
      if (!names.current.length) names.current = (await loadSchemes().catch(() => [] as Scheme[])).map((s) => s[0]);
      const q = arg.toLowerCase();
      const pre = names.current.filter((n) => n.toLowerCase().startsWith(q));
      const inn = names.current.filter((n) => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q));
      return { base, items: [...(q ? [] : ["random", "default"]), ...pre, ...inn].slice(0, 200) };
    }
    if ("look".startsWith(head) && head.length >= 2) return { base, items: LOOK_NAMES.filter((l) => l.startsWith(arg)) };
    return { base, items: [] };
  }, []);

  const onCmdKey = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" || (e.key === "Backspace" && !cmd)) { e.preventDefault(); close(); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      const line = cmd;
      close();
      await run(line);
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const back = e.shiftKey ? -1 : 1;
      if (wild && wild.items.length) {
        const at = (wild.at + back + wild.items.length) % wild.items.length;
        setWild({ ...wild, at });
        setCmd(wild.base + wild.items[at]);
        return;
      }
      const c = await candidates(cmd);
      if (!c.items.length) return;
      if (c.items.length === 1) { setCmd(c.base + c.items[0] + (c.base ? "" : " ")); setWild(null); return; }
      setWild({ items: c.items, at: 0, base: c.base });
      setCmd(c.base + c.items[0]);
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = hist.current;
      if (!h.length) return;
      histAt.current = Math.max(-1, Math.min(h.length - 1, histAt.current + (e.key === "ArrowUp" ? 1 : -1)));
      setCmd(histAt.current < 0 ? "" : h[histAt.current]);
      return;
    }
  };

  // The wildmenu shows a window of candidates around the chosen one.
  const wildView = useMemo(() => {
    if (!wild) return null;
    const from = Math.max(0, Math.min(wild.at - 3, wild.items.length - 8));
    return { from, items: wild.items.slice(from, from + 8) };
  }, [wild]);

  const sname = scheme?.s[0];
  const dots = scheme ? (scheme.s.slice(7) as string[]) : [];
  const place = where.path === "/" ? (where.section ? `/#${where.section}` : "/") : where.path;

  return (
    <div className={`vim${mode === "command" ? " is-cmd" : ""}`} aria-label="modeline">
      <span ref={cell} className="vim-probe" aria-hidden="true">0123456789</span>
      {out && (
        <div className="vim-pager glass" role="dialog" aria-label={out.title}>
          <pre>{out.lines.join("\n")}</pre>
          <p className="vim-more">-- press any key to continue --</p>
        </div>
      )}
      {wildView && (
        <div className="vim-wild" role="listbox">
          {wildView.from > 0 && <span className="dim">&lt; </span>}
          {wildView.items.map((w, i) => (
            <span key={w} role="option" aria-selected={wildView.from + i === wild!.at} className={wildView.from + i === wild!.at ? "on" : ""}>
              {w}
            </span>
          ))}
          {wildView.from + wildView.items.length < wild!.items.length && <span className="dim"> &gt; ({wild!.items.length})</span>}
        </div>
      )}
      <div className="vim-line">
        {mode === "command" ? (
          <label className="vim-cmd">
            <span>:</span>
            <input
              ref={input}
              value={cmd}
              onChange={(e) => { setCmd(e.target.value); setWild(null); histAt.current = -1; }}
              onKeyDown={onCmdKey}
              onBlur={() => setTimeout(() => setMode((m) => (document.activeElement === input.current ? m : "normal")), 0)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              aria-label="command"
            />
          </label>
        ) : (
          <>
            <button className="vim-mode" onClick={openCmd} title="type : for commands, ? for help">NORMAL</button>
            <span className="vim-file">hand.xibe.ai{place}</span>
            {msg ? (
              <span className={`vim-msg${msg.err ? " err" : ""}`} role="status">{msg.text}</span>
            ) : (
              <span className="vim-hint"><kbd>:</kbd> commands <kbd>?</kbd> help <kbd>j</kbd><kbd>k</kbd> scroll</span>
            )}
            <span className="vim-right">
              {sname && (
                <button className="vim-scheme" onClick={() => { openCmd(); setCmd("colo "); }} title="change the scheme: :colo {name}">
                  <span className="dots" aria-hidden="true">
                    {[1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ background: `#${dots[i]}` }} />)}
                  </span>
                  {sname}
                </button>
              )}
              {look && <span className="vim-seg">{look}</span>}
              <span className="vim-seg" title="this window, in 14 px monospace cells">{where.cols}×{where.rows}</span>
              <span className="vim-pos">{where.pos}</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}
