#!/usr/bin/env node
// Everything the site states about hand comes from the hand repo itself, read
// here before each build, so none of it can go stale:
//
//   CMakeLists.txt                     the version
//   docs/benchmarks.md                 the vtebench table (every number on the site)
//   docs/releases/*.md                 the release notes
//   README.md, docs/**/*.md            the docs (scripts/docs.mjs) -> public/docs.json, the search
//   include/hand/config/schemes_gen.hpp the 913 colour schemes -> public/schemes.json
//   docs/img/*, docs/demo.mp4          screenshots and the film -> public/media/
//   res/wordmark.svg                   the landscape logo -> public/logo.svg
//   res/linux/hand.png                 the icon -> app/icon.png, app/apple-icon.png
//   GitHub releases API                the latest release's files and sizes
//                                      (falls back to the names tools/package.sh makes)
//
// The repo is HAND_REPO (a local checkout) or else a shallow, sparse clone of
// github.com/1ay1/hand kept in .cache/hand and brought up to date each run.
// Writes lib/generated/. Run by `npm run build` / `npm run dev`.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectDocs } from "./docs.mjs";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GEN = path.join(SITE, "lib", "generated");
const MEDIA = path.join(SITE, "public", "media");
const CACHE = path.join(SITE, ".cache");
for (const d of [GEN, path.join(GEN, "docs"), MEDIA, CACHE, path.join(SITE, "app")]) fs.mkdirSync(d, { recursive: true });
const say = (...a) => console.log("prepare:", ...a);

const NEEDED = ["CMakeLists.txt", "README.md", ".gitmodules", "docs", "include/hand/config/schemes_gen.hpp", "res/linux/hand.png", "res/wordmark.svg"];
function handRepo() {
  if (process.env.HAND_REPO) return path.resolve(process.env.HAND_REPO);
  const dir = path.join(CACHE, "hand");
  const git = (...a) => execFileSync("git", ["-C", dir, ...a], { stdio: ["ignore", "ignore", "inherit"] });
  if (!fs.existsSync(path.join(dir, ".git"))) {
    say("cloning 1ay1/hand (sparse)");
    execFileSync("git", ["clone", "--quiet", "--depth", "1", "--filter=blob:none", "--no-checkout",
      process.env.HAND_REMOTE || "https://github.com/1ay1/hand.git", dir], { stdio: "inherit" });
  }
  git("sparse-checkout", "set", "--no-cone", ...NEEDED.map((p) => "/" + p));   // every time: a clone made before a path was needed gets it
  git("fetch", "--quiet", "--depth", "1", "--tags", "--force", "origin", "main");
  git("reset", "--quiet", "--hard", "FETCH_HEAD");
  return dir;
}
const REPO = handRepo();
say("hand repo", REPO, execFileSync("git", ["-C", REPO, "rev-parse", "--short", "HEAD"]).toString().trim());

const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const write = (p, v) => fs.writeFileSync(path.join(GEN, p), JSON.stringify(v, null, 1) + "\n");
const copy = (from, to) => { fs.copyFileSync(from, to); fs.chmodSync(to, 0o644); };

// ---- version ---------------------------------------------------------------
const version = read("CMakeLists.txt").match(/project\(hand VERSION ([0-9.]+)/)[1];
say("version", version);

// ---- benchmarks: the table in docs/benchmarks.md ----------------------------
function parseBench(md) {
  const lines = md.split("\n");
  const head = lines.findIndex((l) => l.startsWith("| benchmark"));
  const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
  const strip = (s) => s.replace(/\*\*/g, "").replace(/`/g, "");
  const terminals = cells(lines[head]).slice(1).map(strip);
  const rows = [];
  let geomean = null;
  for (let i = head + 2; i < lines.length && lines[i].startsWith("|"); i++) {
    const c = cells(lines[i]);
    const name = strip(c[0]);
    const vals = c.slice(1).map((v) => ({ v: Number(strip(v)), best: v.includes("**") }));
    if (name.includes("geometric mean")) geomean = vals.map((x) => x.v);
    else rows.push({ name, vals });
  }
  const machine = (md.match(/\*\*Machine:\*\*([^]*?)\n\n/) || [, ""])[1].replace(/\s+/g, " ").trim();
  const wins = terminals.map((_, t) => rows.filter((r) => r.vals[t].best).length);
  return { terminals, rows, geomean, wins, machine };
}
const bench = parseBench(read("docs/benchmarks.md"));
if (!bench.geomean || bench.terminals[0] !== "hand") throw new Error("docs/benchmarks.md: table not understood");
write("bench.json", bench);
say("bench", bench.rows.length, "workloads,", bench.terminals.length, "terminals; hand wins", bench.wins[0]);

// ---- colour schemes ----------------------------------------------------------
{
  const src = read("include/hand/config/schemes_gen.hpp");
  // {name, light, paper, ink, cursor, selection, accent, {16 ansi}, cursor_text, selection_fg}
  // (the last two since hand 12c43e6: a colour or kUnset; optional here so older trees still parse)
  const re = /\{"((?:[^"\\]|\\.)*)", (true|false), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}),\s*\{([^}]*)\}(?:,\s*(?:0x[0-9A-F]{6}|kUnset),\s*(?:0x[0-9A-F]{6}|kUnset))?\}/g;
  const hex = (h) => h.slice(2).toLowerCase();
  const all = [];
  for (const m of src.matchAll(re)) {
    const ansi = m[8].split(",").map((s) => hex(s.trim()));
    // [name, light, paper, ink, cursor, selection, accent, ...16 ansi]
    all.push([m[1].replace(/\\(.)/g, "$1"), m[2] === "true" ? 1 : 0, hex(m[3]), hex(m[4]), hex(m[5]), hex(m[6]), hex(m[7]), ...ansi]);
  }
  const declared = Number(src.match(/(\d+) presets/)[1]);
  if (all.length !== declared) throw new Error(`schemes: parsed ${all.length} of ${declared}`);
  fs.writeFileSync(path.join(SITE, "public", "schemes.json"), JSON.stringify(all));
  // the first paint needs only the default (settings.cpp: Aztec Sunset) and a few picks
  const pick = ["Aztec Sunset", "Catppuccin Mocha", "Tokyo Night", "Rose Pine", "Gruvbox Dark", "Nord", "Dracula", "Catppuccin Latte"];
  const featured = pick.map((n) => all.find((s) => s[0] === n)).filter(Boolean);
  write("schemes.json", { count: all.length, featured });
  say("schemes", all.length);
}

// ---- media -------------------------------------------------------------------
const sha = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 12);
const have = (cmd) => {
  try { execFileSync(cmd, ["-version"], { stdio: "ignore" }); return true; } catch { return false; }
};
const media = {};
for (const name of ["panes", "minimap", "hints", "schemes", "social"]) {
  const src = path.join(REPO, "docs", "img", `${name}.jpg`);
  const h = sha(src);
  copy(src, path.join(MEDIA, `${name}.jpg`));
  media[name] = `/media/${name}.jpg?v=${h}`;
}
{
  // The film: a 1280-wide web cut (about half the bytes), made once per
  // source and cached; the original when there is no ffmpeg.
  const src = path.join(REPO, "docs", "demo.mp4");
  const h = sha(src);
  const cut = path.join(CACHE, `demo-${h}.mp4`);
  const poster = path.join(CACHE, `demo-${h}.jpg`);
  if (have("ffmpeg")) {
    if (!fs.existsSync(cut)) {
      say("encoding the film (once per source)");
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "slow",
        "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", cut + ".tmp.mp4"]);
      fs.renameSync(cut + ".tmp.mp4", cut);
    }
    if (!fs.existsSync(poster))
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", "2", "-i", src, "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "4", poster]);
    copy(cut, path.join(MEDIA, "demo.mp4"));
    copy(poster, path.join(MEDIA, "demo.jpg"));
  } else {
    copy(src, path.join(MEDIA, "demo.mp4"));
    copy(path.join(REPO, "docs", "img", "social.jpg"), path.join(MEDIA, "demo.jpg"));
  }
  media.demo = `/media/demo.mp4?v=${h}`;
  media.demoPoster = `/media/demo.jpg?v=${h}`;
  media.demoFull = `https://github.com/1ay1/hand/raw/main/docs/demo.mp4`;
}
copy(path.join(REPO, "res", "wordmark.svg"), path.join(SITE, "public", "logo.svg"));   // the landscape logo
for (const f of ["icon.png", "apple-icon.png"]) copy(path.join(REPO, "res", "linux", "hand.png"), path.join(SITE, "app", f));
write("media.json", media);

// ---- the icon as half blocks, for handfetch (▀ = top pixel in the foreground
// colour, bottom pixel in the background). Drawn on a pixel grid, not scaled
// down from the PNG: each of the icon's pixels (tools/logo.py's 6x8 h and
// underscore cursor on the dark tile) is a 2x2 block, so every edge is sharp.
{
  const W = 30, H = 30, S = 2;
  const H_ROWS = ["XX....", "XX....", "XX....", "XXXXXX", "XX..XX", "XX..XX", "XX..XX", "XX..XX"];
  const lit = new Map();   // "x,y" -> "teal" | "blue"
  const gx = Math.floor((W - 11 * S) / 2), gy = Math.floor((H - 8 * S) / 2);
  const put = (fx, fy, kind) => { for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) lit.set(`${gx + fx * S + dx},${gy + fy * S + dy}`, kind); };
  H_ROWS.forEach((r, y) => [...r].forEach((c, x) => { if (c === "X") put(x, y, "teal"); }));
  for (let x = 7; x < 11; x++) put(x, 7, "blue");
  const TEAL = [0x74, 0xe6, 0xd2], BLUE = [0x3f, 0x9e, 0xdb], TILE = "151a21", EDGE = "222932";
  const hex = (c) => c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const R = 5;   // the tile's corner, in pixels
  const inside = (x, y) => {
    const cx = x < R ? R - 0.5 : x >= W - R ? W - R - 0.5 : x, cy = y < R ? R - 0.5 : y >= H - R ? H - R - 0.5 : y;
    return Math.hypot(x - cx, y - cy) <= R;
  };
  const px = (x, y) => {
    if (!inside(x, y)) return null;
    const k = lit.get(`${x},${y}`);
    if (k === "blue") return hex(BLUE);
    if (k === "teal") { const t = Math.min(1, Math.max(0, (x + y - 8) / 42)); return hex(TEAL.map((v, i) => v + (BLUE[i] - v) * t)); }
    return x === 0 || y === 0 || x === W - 1 || y === H - 1 || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1) ? EDGE : TILE;
  };
  const art = [];
  for (let y = 0; y < H; y += 2) art.push(Array.from({ length: W }, (_, x) => [px(x, y), px(x, y + 1)]));
  write("icon-art.json", { art });
}

// ---- docs the pages render (markdown) -----------------------------------------
fs.rmSync(path.join(GEN, "docs"), { recursive: true, force: true });
fs.mkdirSync(path.join(GEN, "docs", "releases"), { recursive: true });
copy(path.join(REPO, "docs", "benchmarks.md"), path.join(GEN, "docs", "benchmarks.md"));
for (const f of fs.readdirSync(path.join(REPO, "docs", "releases")))
  if (f.endsWith(".md")) copy(path.join(REPO, "docs", "releases", f), path.join(GEN, "docs", "releases", f));

// ---- the docs: every section of the README, every file under docs/ --------------
{
  const pics = path.join(MEDIA, "docs");
  fs.rmSync(pics, { recursive: true, force: true });
  const image = (p) => {
    const name = p.replace(/^docs\/(img\/)?/, "").replace(/\//g, "-");
    fs.mkdirSync(pics, { recursive: true });
    copy(path.join(REPO, p), path.join(pics, name));
    return `/media/docs/${name}?v=${sha(path.join(REPO, p))}`;
  };
  const { search, ...docs } = collectDocs(REPO, { image, say });
  const git = (...a) => execFileSync("git", ["-C", REPO, ...a]).toString().trim();
  write("docs.json", { ...docs, sha: git("rev-parse", "HEAD"), date: git("log", "-1", "--format=%cs") });
  fs.writeFileSync(path.join(SITE, "public", "docs.json"), JSON.stringify(search));
  say("docs", docs.pages.length, "pages,", search.length, "sections to search");
}

// ---- releases ----------------------------------------------------------------
// The notes in the repo are the source of truth; GitHub adds the files and sizes.
const notes = fs.readdirSync(path.join(REPO, "docs", "releases"))
  .filter((f) => /^\d+\.\d+\.\d+\.md$/.test(f))
  .map((f) => f.slice(0, -3))
  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

function expectedAssets(v) {   // tools/package.sh's names
  return [
    `hand-${v}-macos-arm64.dmg`, `hand-${v}-macos-x86_64.dmg`,
    `hand-${v}-windows-x64-setup.exe`, `hand-${v}-windows-x64.zip`,
    `hand-${v}-windows-arm64-setup.exe`, `hand-${v}-windows-arm64.zip`,
    `hand_${v}_amd64.deb`, `hand_${v}_arm64.deb`,
    `hand-${v}-1.x86_64.rpm`, `hand-${v}-1.aarch64.rpm`,
    `hand-${v}-1-x86_64.pkg.tar.zst`, `hand-${v}-1-aarch64.pkg.tar.zst`,
    `hand-${v}-linux-x86_64.tar.gz`, `hand-${v}-linux-aarch64.tar.gz`,
  ].map((name) => ({ name, size: 0 }));
}

let release = null;
try {
  const headers = { "user-agent": "hand.xibe.ai", accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch("https://api.github.com/repos/1ay1/hand/releases/latest", { headers, signal: AbortSignal.timeout(10000) });
  if (r.ok) {
    const j = await r.json();
    release = {
      tag: j.tag_name,
      version: j.tag_name.replace(/^v/, ""),
      date: (j.published_at || "").slice(0, 10),
      assets: j.assets.filter((a) => !a.name.startsWith("SHA256SUMS")).map((a) => ({ name: a.name, size: a.size })),
    };
  } else say("GitHub API", r.status, "- using the repo's release names");
} catch (e) {
  say("GitHub API unreachable (" + e.message + ") - using the repo's release names");
}
if (!release) {
  const v = notes[0] || version;
  let date = "";
  try { date = execFileSync("git", ["-C", REPO, "log", "-1", "--format=%cs", `v${v}`]).toString().trim(); } catch {}
  release = { tag: `v${v}`, version: v, date, assets: expectedAssets(v) };
}
write("release.json", { ...release, notes });
say("release", release.tag, release.assets.length, "files");
