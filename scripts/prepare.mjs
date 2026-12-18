#!/usr/bin/env node
// Everything the site states about hand comes from the hand repo itself, read
// here before each build, so none of it can go stale:
//
//   CMakeLists.txt                     the version
//   docs/benchmarks.md                 the vtebench table (every number on the site)
//   docs/releases/*.md                 the release notes
//   include/hand/config/schemes_gen.hpp the 913 colour schemes -> public/schemes.json
//   docs/img/*, docs/demo.mp4          screenshots and the film -> public/media/
//   res/wordmark.svg                   the landscape logo -> public/wordmark.svg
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

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GEN = path.join(SITE, "lib", "generated");
const MEDIA = path.join(SITE, "public", "media");
const CACHE = path.join(SITE, ".cache");
for (const d of [GEN, path.join(GEN, "docs"), MEDIA, CACHE, path.join(SITE, "app")]) fs.mkdirSync(d, { recursive: true });
const say = (...a) => console.log("prepare:", ...a);

const NEEDED = ["CMakeLists.txt", "docs", "include/hand/config/schemes_gen.hpp", "res/linux/hand.png", "res/wordmark.svg"];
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
  const re = /\{"((?:[^"\\]|\\.)*)", (true|false), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}), (0x[0-9A-F]{6}),\s*\{([^}]*)\}\}/g;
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
copy(path.join(REPO, "res", "wordmark.svg"), path.join(SITE, "public", "wordmark.svg"));   // the landscape logo
for (const f of ["icon.png", "apple-icon.png"]) copy(path.join(REPO, "res", "linux", "hand.png"), path.join(SITE, "app", f));
write("media.json", media);

// ---- the icon as half blocks, for handfetch (chafa-style: ▀ = top pixel in
// the foreground colour, bottom pixel in the background) -----------------------
{
  const N = 30;
  let art = null;
  if (have("ffmpeg")) {
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(REPO, "res", "linux", "hand.png"),
      "-vf", `scale=${N}:${N}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"]);
    const px = (x, y) => {
      const o = (y * N + x) * 4;
      return raw[o + 3] < 96 ? null : [raw[o], raw[o + 1], raw[o + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    };
    art = [];
    for (let y = 0; y < N; y += 2) {
      const row = [];
      for (let x = 0; x < N; x++) row.push([px(x, y), px(x, y + 1)]);
      art.push(row);
    }
  }
  write("icon-art.json", { art });
}

// ---- docs the pages render (markdown) -----------------------------------------
fs.rmSync(path.join(GEN, "docs"), { recursive: true, force: true });
fs.mkdirSync(path.join(GEN, "docs", "releases"), { recursive: true });
copy(path.join(REPO, "docs", "benchmarks.md"), path.join(GEN, "docs", "benchmarks.md"));
for (const f of fs.readdirSync(path.join(REPO, "docs", "releases")))
  if (f.endsWith(".md")) copy(path.join(REPO, "docs", "releases", f), path.join(GEN, "docs", "releases", f));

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
