#!/usr/bin/env node
// The terminal edition: what `curl handterm.org` prints. Built from the same
// lib/generated/*.json the web pages use (run after prepare.mjs), written to
// public/t/<page>/index.ansi; nginx hands these to curl, wget and friends
// (deploy/hand.xibe.ai.nginx). 24-bit colour, OSC 8 links, 80 columns.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderer } from "./ansi.mjs";
import { parse, resolver } from "./docs.mjs";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GEN = path.join(SITE, "lib", "generated");
const OUT = path.join(SITE, "public", "t");
const json = (f) => JSON.parse(fs.readFileSync(path.join(GEN, f), "utf8"));
const bench = json("bench.json");
const release = json("release.json");
const schemes = json("schemes.json");
const docs = json("docs.json");

// ---- escapes ----------------------------------------------------------------
const E = "\x1b[";
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
const fg = (h, s) => `${E}38;2;${rgb(h).join(";")}m${s}${E}39m`;
const bg = (h, s) => `${E}48;2;${rgb(h).join(";")}m${s}${E}49m`;
const b = (s) => `${E}1m${s}${E}22m`;
const link = (url, text = url) => `\x1b]8;;${url}\x1b\\${text}\x1b]8;;\x1b\\`;
const INK = "eaeef2", DIM = "a4aeb9", FAINT = "67717c", TEAL = "62dcc8", BLUE = "3f9edb";
const dim = (s) => fg(DIM, s), faint = (s) => fg(FAINT, s), teal = (s) => fg(TEAL, s);
const mixHex = (a, c, t) => rgb(a).map((v, i) => Math.round(v + (rgb(c)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const grad = (s, from = "74e6d2", to = BLUE) => {
  const cs = [...s];
  return cs.map((ch, i) => (ch === " " ? ch : fg(mixHex(from, to, i / Math.max(cs.length - 1, 1)), ch))).join("");
};
const width = (s) => [...s.replace(/\x1b\[[0-9;]*m|\x1b\]8;;[^\x1b]*\x1b\\/g, "")].length;
const pad = (s, n) => s + " ".repeat(Math.max(0, n - width(s)));
const rule = (title) => `  ${b(fg(INK, title))} ${faint("─".repeat(Math.max(4, 74 - width(title))))}`;

// ---- the wordmark: hand in half blocks, x-height at row 1.5 -------------------
const GLYPHS = {
  h: ["██    ", "██▄▄▄▄", "██  ██", "██  ██"],
  a: ["      ", "▄▄▄▄▄▄", " ▄▄▄██", "██▄▄██"],
  n: ["      ", "▄▄▄▄▄▄", "██  ██", "██  ██"],
  d: ["    ██", "▄▄▄▄██", "██  ██", "██▄▄██"],
};
const mark = [0, 1, 2, 3].map((r) => "  " + grad(["h", "a", "n", "d"].map((c) => GLYPHS[c][r]).join(" ")));

// ---- the numbers ------------------------------------------------------------
const T = bench.terminals;
const rows = bench.rows.map((r) => {
  const hand = r.vals[0].v;
  let best = Infinity;
  for (let i = 1; i < T.length; i++) best = Math.min(best, r.vals[i].v);
  const names = T.filter((_, i) => i > 0 && r.vals[i].v === best);
  const next = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0];
  return { name: r.name, hand, won: r.vals[0].best, next, nextV: best };
});
const order = T.map((name, i) => ({ name, g: bench.geomean[i] })).sort((x, y) => x.g - y.g);
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const wins = bench.wins[0], total = rows.length, others = T.length - 1;
const EIGHTHS = " ▏▎▍▌▋▊▉";
const bar = (frac, cells) => {
  const e = Math.max(1, Math.round(frac * cells * 8));
  return "█".repeat(Math.floor(e / 8)) + (e % 8 ? EIGHTHS[e % 8] : "");
};

// ---- downloads --------------------------------------------------------------
const dl = (f) => `https://github.com/1ay1/hand/releases/download/${release.tag}/${f}`;
const asset = (re) => release.assets.find((a) => re.test(a.name))?.name;
const installs = [
  ["macOS", asset(/macos-arm64\.dmg$/), (f) => `curl -LO ${dl(f)}`, "Apple silicon; Intel: -macos-x86_64.dmg"],
  ["Arch", asset(/x86_64\.pkg\.tar\.zst$/), (f) => `sudo pacman -U ${dl(f)}`],
  ["Fedora", asset(/x86_64\.rpm$/), (f) => `sudo dnf install ${dl(f)}`],
  ["Debian, Ubuntu", asset(/_amd64\.deb$/), (f) => `curl -LO ${dl(f)} && sudo apt install ./${f}`],
  ["Windows", asset(/windows-x64-setup\.exe$/), (f) => dl(f), "installer, no admin; a portable .zip too"],
].filter(([, f]) => f);

// ---- pages ------------------------------------------------------------------
const head = () => [
  "",
  ...mark.map((l, i) => (i === 3 ? `${l}   ${faint(release.tag)}` : l)),
  "",
  `  ${b(fg(INK, "A terminal, and only a terminal."))}`,
  `  ${dim("Probably the most beautiful in the world.")} ${b(grad("Definitely the fastest."))}`,
  "",
];

function home() {
  const handG = order[0].g;
  const L = [...head()];
  L.push(rule(`vtebench: × the fastest at each workload, geometric mean`));
  L.push("");
  for (const o of order) {
    const me = o.name === "hand";
    const fill = bar(handG / o.g, 44);
    L.push(`  ${pad(me ? b(teal(o.name)) : dim(o.name), 11)}${me ? grad(fill) : faint(fill)}${" ".repeat(Math.max(1, 46 - [...fill].length))}${me ? b(teal(o.g.toFixed(2) + "×")) : dim(o.g.toFixed(2) + "×")}`);
  }
  L.push("");
  const loss = rows.filter((r) => !r.won);
  L.push(`  ${dim(`Fastest at ${words[wins]} of ${words[total]} workloads against ${words[others]} other terminals.`)}`);
  for (const l of loss) L.push(`  ${dim("The one it isn't:")} ${l.name} ${faint(`(hand ${l.hand} ms, ${l.next} ${l.nextV} ms)`)}`);
  L.push(`  ${dim("Every number:")} ${teal("curl handterm.org/benchmarks")}`);
  L.push("");
  L.push(rule(`${schemes.count} colour schemes; a few`));
  L.push("");
  for (const s of schemes.featured) {
    const [name, , paper, ink, , , , ...ansi] = s;
    const sample = bg(paper, fg(ink, " ~ ") + fg(ansi[2], "❯ ") + fg(ink, "hand "));
    L.push(`  ${pad(dim(name), 20)}${sample} ${ansi.slice(0, 16).map((c) => bg(c, "  ")).join("")}`);
  }
  L.push("");
  L.push(rule(`get ${release.tag}`));
  L.push("");
  for (const [os, f, cmd, note] of installs) {
    L.push(`  ${b(fg(INK, os))}${note ? "  " + faint(note) : ""}`);
    L.push(`  ${faint(os === "Windows" ? "↓" : "$")} ${link(dl(f), cmd(f))}`);
  }
  L.push(`  ${faint("every file:")} ${link(`https://github.com/1ay1/hand/releases/tag/${release.tag}`)}`);
  L.push("");
  L.push(`  ${faint("hand isn't notarized yet; on macOS clear the download flag once:")}`);
  L.push(`  ${faint("$")} xattr -dr com.apple.quarantine /Applications/hand.app`);
  L.push("");
  L.push(rule("elsewhere"));
  L.push("");
  L.push(`  ${pad(dim("web"), 9)}${link("https://handterm.org")}   ${faint("(open it in a browser for the glass)")}`);
  L.push(`  ${pad(dim("source"), 9)}${link("https://github.com/1ay1/hand")}   ${faint("MIT")}`);
  L.push(`  ${pad(dim("docs"), 9)}${teal("curl handterm.org/docs")}`);
  L.push(`  ${pad(dim("notes"), 9)}${teal("curl handterm.org/releases")}`);
  L.push("");
  return L;
}

function benchmarks() {
  const L = [...head()];
  L.push(rule("vtebench, milliseconds, lower is faster"));
  L.push("");
  L.push(`  ${pad(faint("workload"), 31)}${pad(faint("hand"), 7)}${faint("fastest of the other " + words[others])}`);
  for (const r of rows) {
    const x = r.nextV / r.hand;
    const verdict = r.won
      ? r.nextV === r.hand ? faint("tied") : teal(`${x.toFixed(1)}× faster`)
      : fg("e0a060", `${(r.hand / r.nextV).toFixed(1)}× slower`);
    L.push(`  ${pad(r.name, 31)}${pad(r.won ? b(teal(String(r.hand))) : String(r.hand), 7)}${pad(dim(`${r.next} ${r.nextV}`), 26)}${verdict}`);
  }
  L.push("");
  L.push(rule("× the fastest, geometric mean over all " + total));
  L.push("");
  for (const o of order) L.push(`  ${pad(o.name === "hand" ? b(teal(o.name)) : dim(o.name), 11)}${o.name === "hand" ? b(teal(o.g.toFixed(2))) : o.g.toFixed(2)}`);
  L.push("");
  L.push(`  ${dim("Method, machine, and how to run it yourself:")}`);
  L.push(`  ${link("https://handterm.org/benchmarks/")}`);
  L.push(`  ${link("https://github.com/1ay1/hand/blob/main/docs/benchmarks.md")}`);
  L.push("");
  return L;
}

function releases() {
  const L = [...head()];
  const dir = path.join(GEN, "docs", "releases");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".md")) : [];
  const ver = (f) => f.replace(/\.md$/, "").replace(/^v/, "").split(".").map(Number);
  files.sort((x, y) => { const a = ver(x), c = ver(y); for (let i = 0; i < 3; i++) if (a[i] !== c[i]) return (c[i] || 0) - (a[i] || 0); return 0; });
  for (const f of files) {
    L.push(rule(f.replace(/\.md$/, "")));
    L.push("");
    let skip = false, body = false;
    for (const raw of fs.readFileSync(path.join(dir, f), "utf8").split("\n")) {
      if (/^#\s/.test(raw)) continue;
      // the bold tagline that opens each release, as the web page drops it
      if (!body && /^\*\*.*\*\*\\?\s*$/.test(raw.trim())) continue;
      if (raw.trim()) body = true;
      if (/^##\s+(download|install)/i.test(raw)) { skip = true; continue; }
      if (/^##\s/.test(raw)) { skip = false; L.push(`  ${b(fg(INK, raw.replace(/^##\s+/, "")))}`); continue; }
      if (skip) continue;
      const line = raw
        .replace(/\\$/, "")
        .replace(/\*\*(.+?)\*\*/g, (_, t) => b(t))
        .replace(/`([^`]+)`/g, (_, t) => teal(t))
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => link(u.startsWith("http") ? u : `https://github.com/1ay1/hand/blob/main/docs/releases/${u}`, t));
      L.push(raw.trim() ? `  ${line}` : "");
    }
    L.push("");
  }
  return L;
}

// ---- docs: one page each, from the same markdown the web pages are made of -----
const WEB = "https://handterm.org";
const toLink = resolver(docs.links, docs.modules);
const glow = renderer({
  b, dim, faint, teal, link, width, site: WEB,
  head: (s, level) => (level <= 2 ? b(grad(s.replace(/\x1b\[[0-9;]*m/g, ""))) : b(fg(INK, s))),
});
const source = `main@${docs.sha.slice(0, 7)}, ${docs.date}`;

function docsHome() {
  const L = [...head()];
  L.push(...glow(parse(docs.home, toLink).tokens));
  const name = Math.max(...docs.pages.map((p) => p.slug.length));
  for (const dir of [...new Set(docs.pages.map((p) => p.dir))]) {
    L.push(rule(dir === "README.md" ? "using hand" : `${dir}/`), "");
    for (const p of docs.pages.filter((p) => p.dir === dir)) {
      const room = 78 - name - 4;
      const text = p.desc.length > room ? p.desc.slice(0, room - 1).replace(/\s\S*$/, "") + "…" : p.desc;
      L.push(`  ${link(WEB + p.href, pad(teal(p.slug), name))}  ${dim(text)}`);
    }
    L.push("");
  }
  L.push(`  ${dim("read one:")} ${teal("curl handterm.org/docs/ssh")}   ${dim("page it:")} ${teal("curl handterm.org/docs/ssh | less -R")}`);
  L.push(`  ${faint(`from github.com/1ay1/hand, ${source}`)}`, "");
  return L;
}

function docPage(p, i) {
  const L = ["", `  ${b(grad(p.title))}`, `  ${faint(`${p.file} · ${source}`)}`, ""];
  L.push(...glow(parse(p, toLink).tokens));
  const next = docs.pages[i + 1];
  L.push(`  ${faint("─".repeat(76))}`);
  L.push(`  ${dim("web")} ${link(WEB + p.href)}`);
  if (next) L.push(`  ${dim("next")} ${teal(`curl handterm.org${next.href.replace(/\/$/, "")}`)}`);
  L.push("");
  return L;
}

const notFound = () => [...head(), `  ${dim("404: no such page.")} ${teal("curl handterm.org")}`, ""];

fs.rmSync(OUT, { recursive: true, force: true });   // a doc that is gone is gone here too
const pages = { "": home, benchmarks, releases, docs: docsHome, "404": notFound };
docs.pages.forEach((p, i) => { pages[`docs/${p.slug}`] = () => docPage(p, i); });
for (const [p, make] of Object.entries(pages)) {
  const dir = path.join(OUT, p);
  fs.mkdirSync(dir, { recursive: true });
  const text = make().join("\n").replace(/\n{3,}/g, "\n\n") + `${E}0m\n`;
  fs.writeFileSync(path.join(dir, "index.ansi"), text);
}
console.log("terminal:", Object.keys(pages).length, "pages");
