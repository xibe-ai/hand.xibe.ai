import Link from "next/link";
import { Block, Run } from "@/components/Block";
import { Copy } from "@/components/Copy";
import { Demo } from "@/components/Demo";
import { Get } from "@/components/Get";
import { LastLogin } from "@/components/LastLogin";
import { Race } from "@/components/Race";
import { Schemes } from "@/components/Schemes";
import { pages } from "@/lib/docs";
import { bench, benchFacts, fmtSize, iconArt, media, release, schemes, site, word, type Scheme } from "@/lib/site";

const XATTR = "xattr -dr com.apple.quarantine /Applications/hand.app";
const BUILD = `git clone --recursive https://github.com/1ay1/hand
cd hand
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target hand
./build/hand`;

// --- handfetch: the icon as a grid of half-block cells (▀: top pixel, bottom
// pixel), made from res/linux/hand.png at build; the curl edition prints it
// as real ▀ characters
function Art() {
  const art = (iconArt as { art: ([string | null, string | null][][]) | null }).art;
  if (!art) return null;
  return (
    <div className="art" aria-hidden="true">
      {art.map((row, y) => (
        <div key={y}>
          {row.map(([t, b], x) => (
            <i key={x} style={t || b ? { background: `linear-gradient(${t ? `#${t}` : "transparent"} 50%, ${b ? `#${b}` : "transparent"} 50%)` } : undefined} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Fetch() {
  const f = benchFacts();
  const handG = f.order.find((o) => o.name === "hand")!.g;
  const rows: [string, React.ReactNode][] = [
    ["hand", <>{release.version}{release.date ? ` · ${release.date}` : ""} · MIT</>],
    ["runs on", "macOS 15+ · Linux, Wayland · Windows 10 1809+"],
    ["draws", "on the GPU, every frame (Metal on macOS)"],
    ["speed", <>fastest at {f.wins} of {f.total} vtebench workloads, {handG.toFixed(2)}× the fastest overall</>],
    ["schemes", <>{schemes.count}, previewed live · <Run c="fzf">browse</Run></>],
    ["looks", "solid · glass · frosted · clear"],
    ["built on", <><a href="https://github.com/1ay1/toe">toe</a> (VT engine) · <a href="https://github.com/1ay1/mayag">mayag</a> (GPU toolkit) · <a href="https://github.com/1ay1/vibe">vibe</a> (config)</>],
    ["source", <a href={site.github}>github.com/1ay1/hand</a>],
  ];
  return (
    <div className="fetch">
      <Art />
      <div className="fetch-info">
        <div><b className="acc">guest</b>@<b className="acc">handterm.org</b></div>
        <div className="faint">──────────────────</div>
        {rows.map(([k, v]) => (
          <div key={k} className="kv"><b className="acc">{k}</b><span>{v}</span></div>
        ))}
        <div className="pal" aria-label="the scheme's sixteen colours">
          {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ background: `var(--c${i})` }} />)}
        </div>
      </div>
    </div>
  );
}

function BenchTable() {
  const f = benchFacts();
  return (
    <div className="bt" role="table" aria-label="vtebench: hand against the fastest of the other terminals">
      <div className="bt-r bt-h" role="row">
        <span role="columnheader">workload</span>
        <span role="columnheader" className="n">hand ms</span>
        <span role="columnheader">fastest of the other {word(f.others)}</span>
        <span role="columnheader" className="n">ms</span>
        <span role="columnheader" className="n">hand</span>
      </div>
      {f.rows.map((r) => {
        const tied = r.handBest && r.nextV === r.hand;
        const verdict = r.handBest
          ? tied ? <span className="faint">tied</span> : <span className="f2">{(r.nextV / r.hand).toFixed(1)}× faster</span>
          : <span className="f3">{(r.hand / r.nextV).toFixed(1)}× slower</span>;
        return (
          <div key={r.name} className={`bt-r${r.handBest ? "" : " loss"}`} role="row">
            <span role="cell">{r.name}</span>
            <span role="cell" className={`n${r.handBest ? " acc b" : " f3"}`}>{r.hand}</span>
            <span role="cell" className="dim">{r.next}</span>
            <span role="cell" className="n dim">{r.nextV}</span>
            <span role="cell" className="n">{verdict}</span>
          </div>
        );
      })}
    </div>
  );
}

// each feature, what it is, and the page of the docs that says the rest (a
// page the README no longer has is simply not linked)
const FEATURES: [string, React.ReactNode, string][] = [
  ["glass", "translucent, blurred behind, lit at the rim; four looks or your own", "beautiful"],
  ["type", "sharp at any size, real ligatures, Nerd Font icons, a picker of every monospace face you have", "beautiful"],
  ["cursor", <>glides from cell to cell, leaves a soft trail; ripples, pixie dust or fireworks as you type <Run c="effect fireworks">try it</Run></>, "beautiful"],
  ["motion", "tabs slide in, panes open from the edge, new output fades up; all eased, all optional", "beautiful"],
  ["floods", <><code>cat</code> a huge file of anything, CJK included, and keys still land at once</>, "fast"],
  ["gpu", "every frame the display shows, drawn on the GPU (Metal on macOS)", "fast"],
  ["scrolling", "1:1 with the trackpad, coasting out like the system's own, through scrollback of any length", "fast"],
  ["panes", "tabs and splits you drag anywhere; the panes you're not in dim, and any pane can zoom to fill the tab", "tabs-and-panes-that-move"],
  ["minimap", <>your whole history at the edge; a running build&apos;s newest lines stay in view <span className="faint">(this page&apos;s scrollbar is one: hover it →)</span></>, "fast"],
  ["hints", <>every URL, path and git hash on screen gets a label: type it to open or copy <Run c="hints">try it</Run></>, "smart"],
  ["shell", <>every prompt marked in the gutter, failed ones red; jump prompt to prompt <span className="faint">(here: <kbd>alt+↑</kbd> <kbd>alt+↓</kbd>)</span>, copy a whole output in one key</>, "smart"],
  ["paste-guard", <>a risky paste (<code>sudo</code>, <code>rm -rf</code>, <code>curl | sh</code>, control characters) shows you every line first, flagged</>, "smart"],
  ["find", "search the scrollback or walk it with vim keys; select and a chip offers copy, find or open", "smart"],
  ["ssh", "your hosts in a tab: one login per host, tunnels shown live, a dropped link reconnects by itself", "ssh"],
  ["keeper", "tabs outlive the window, the ssh link, even a reboot; leave one open on a machine and it is there from the next", "ssh"],
  ["protocols", "kitty graphics and keyboard, sixel, OSC 8 links, OSC 52, OSC 133 prompts, synchronized output, undercurl", "smart"],
  ["keys", <><kbd>⌘T</kbd> <kbd>⌘D</kbd> <kbd>⌘F</kbd> on macOS; <kbd>ctrl+shift+…</kbd> elsewhere, so plain <kbd>ctrl</kbd> always reaches your program</>, "keys"],
  ["platforms", "macOS (Metal), Linux (Wayland), Windows (ConPTY): one program on all three", "install"],
];
const docOf = (slug: string) => pages.find((p) => p.slug === slug)?.href;

const SHOTS = [
  ["panes", "tabs and splits"],
  ["minimap", "the minimap and the live tail"],
  ["hints", "hints: type the label"],
  ["schemes", "every setting, live"],
] as const;

const VIBE: [string, string][][] = [
  [["# hand.vibe: every setting hand has, as plain text. The settings tab", "m"]],
  [["# writes it as you change things; you can edit it by hand too.", "m"]],
  [["#", "m"]],
  [["# No AI sidebar, no account, no workspace manager. Open hand and you", "m"]],
  [["# get a shell, with nothing in the way.", "m"]],
  [["", ""]],
  [["font", "k"], [" {", "p"]],
  [["  family ", "f"], ['"JetBrains Mono"', "s"]],
  [["  size ", "f"], ["14", "n"]],
  [["}", "p"]],
  [["colors", "k"], [" {", "p"]],
  [["  scheme ", "f"], ['"Aztec Sunset"', "s"]],
  [["}", "p"]],
  [["window", "k"], [" {", "p"]],
  [["  look ", "f"], ["glass", "n"]],
  [["}", "p"]],
  [["motion", "k"], [" {", "p"]],
  [["  effect ", "f"], ["pixiedust", "n"]],
  [["}", "p"]],
];

const PLATFORMS: { name: string; note: string; rows: [string, string, [RegExp, string][]][] }[] = [
  { name: "macOS", note: "15 or later", rows: [["hand.app", ".dmg", [[/macos-arm64\.dmg$/, "Apple silicon"], [/macos-x86_64\.dmg$/, "Intel"]]]] },
  {
    name: "Windows", note: "10 (1809) or later",
    rows: [
      ["installer", "per user, no admin", [[/windows-x64-setup\.exe$/, "x64"], [/windows-arm64-setup\.exe$/, "ARM"]]],
      ["portable", ".zip, one hand.exe", [[/windows-x64\.zip$/, "x64"], [/windows-arm64\.zip$/, "ARM"]]],
    ],
  },
  {
    name: "Linux", note: "Wayland, glibc 2.39 or later",
    rows: [
      ["Debian, Ubuntu", ".deb", [[/_amd64\.deb$/, "x86_64"], [/_arm64\.deb$/, "arm64"]]],
      ["Fedora, openSUSE", ".rpm", [[/x86_64\.rpm$/, "x86_64"], [/aarch64\.rpm$/, "aarch64"]]],
      ["Arch", ".pkg.tar.zst", [[/x86_64\.pkg\.tar\.zst$/, "x86_64"], [/aarch64\.pkg\.tar\.zst$/, "aarch64"]]],
      ["any other", ".tar.gz", [[/linux-x86_64\.tar\.gz$/, "x86_64"], [/linux-aarch64\.tar\.gz$/, "aarch64"]]],
    ],
  },
];

export default function Home() {
  const f = benchFacts();
  const losses = f.rows.filter((r) => !r.handBest);
  const dl = (file: string) => `https://github.com/1ay1/hand/releases/download/${release.tag}/${file}`;
  const others = bench.terminals.slice(1).join(",");

  return (
    <>
      {/* -------------------------------------------------------- first screen */}
      <LastLogin />
      <Block id="top" cmd="cat README.md | head -3" title="README.md" now delay={80}>
        <h1 className="dh">A terminal, and only a terminal.</h1>
        <p className="strap">
          Probably the most beautiful in the world. <b className="acc">Definitely the fastest.</b>
        </p>
        <p className="faint">
          Fastest at {f.wins} of vtebench&apos;s {f.total} workloads against {word(f.others)} other terminals.{" "}
          <Run c="vtebench">see the numbers</Run> · <Link href="/docs/">read the docs</Link>
        </p>
      </Block>

      <Block id="get" cmd="uname -sm" title="uname -sm && download" now delay={420}>
        <Get assets={release.assets} tag={release.tag} />
      </Block>

      <Block id="fetch" cmd="handfetch" now delay={620}>
        <Fetch />
      </Block>

      {/* ---------------------------------------------------------------- demo */}
      <Block id="demo" cmd="mpv --vo=kitty --loop demo.mp4" title="demo.mp4">
        <Demo src={media.demo} poster={media.demoPoster} full={media.demoFull} />
        <p className="faint">
          52 seconds, unedited, every frame drawn by hand. <a href={media.demoFull}>the sharp original</a>
        </p>
      </Block>

      {/* --------------------------------------------------------------- speed */}
      <Block id="speed" cmd={`vtebench --against ${others}`} title="vtebench">
        <p className="faint">
          # vtebench, the throughput suite alacritty and foot publish
          <br /># median ms to read ~1 MiB of each workload off the pty; lower is faster
        </p>
        <BenchTable />
        <p className="faint gap">
          # each terminal&apos;s geometric mean over all {f.total}, as × the fastest at each workload
          <br /># all run at their own speed; the race stops when hand crosses the line
        </p>
        <Race order={f.order} />
        {losses.map((l) => (
          <p key={l.name} className="gap">
            <span className="f3 b">warning:</span> <span className="f3">{l.name}</span> is the one hand isn&apos;t
            first at: {l.hand} ms; {l.next} {l.nextV} ms.
          </p>
        ))}
        <p className="faint gap">machine: {bench.machine} One font, one window size for all.</p>
        <p>
          <Link href="/benchmarks/">→ how it was measured, and how to run it yourself</Link>
        </p>
      </Block>

      {/* ------------------------------------------------------------- schemes */}
      <Block id="schemes" cmd="fzf --preview 'preview {}' < schemes.txt" title="fzf: schemes">
        <p className="faint">
          # all {schemes.count} schemes hand ships (the iTerm2-Color-Schemes catalogue); Enter wears one on this whole page, as hand&apos;s settings tab does
          <br /># or type <span className="f2">colo dracula</span> at the prompt
        </p>
        <Schemes featured={schemes.featured as Scheme[]} count={schemes.count} />
      </Block>

      {/* ------------------------------------------------------------ features */}
      <Block id="features" cmd="tree features/" title="tree features/">
        <div className="tree">
          <div className="f4 b">features/</div>
          {FEATURES.map(([k, v, doc], i) => (
            <div key={k} className="tr">
              <span className="faint">{i === FEATURES.length - 1 ? "└── " : "├── "}</span>
              {docOf(doc) ? <Link className="f4 b" href={docOf(doc)!} title={`${k}: read about it in the docs`}>{k}</Link> : <span className="f4 b">{k}</span>}
              <span className="dim">{v}</span>
            </div>
          ))}
          <div className="faint">{FEATURES.length} features, 0 sidebars · each name opens its page of the <Link href="/docs/">docs</Link></div>
        </div>
      </Block>

      <Block id="shots" cmd="kitten icat screenshots/*.jpg" title="screenshots">
        <div className="shots">
          {SHOTS.map(([k, d]) => (
            <figure key={k}>
              <img src={media[k]} alt={`hand: ${d}`} loading="lazy" width={1560} height={900} title="click to see it whole" />
              <figcaption><span className="f4">{k}.jpg</span> <span className="faint">{d}</span></figcaption>
            </figure>
          ))}
        </div>
      </Block>

      {/* -------------------------------------------------------------- config */}
      <Block id="config" cmd="cat ~/.config/hand/hand.vibe" title="hand.vibe">
        <pre className="vibe">
          {VIBE.map((line, i) => (
            <div key={i}>{line.map(([t, k], j) => <span key={j} className={`v-${k}`}>{t}</span>)}</div>
          ))}
        </pre>
      </Block>

      {/* ------------------------------------------------------------ download */}
      <Block id="download" cmd={`gh release download ${release.tag} -R 1ay1/hand`} title={`download hand ${release.tag}`}>
        <p className="faint">
          # hand {release.version}{release.date ? `, ${release.date}` : ""}. <Link href="/releases/">what&apos;s new</Link>
        </p>
        <div className="dl">
          {PLATFORMS.map((p) =>
            p.rows.map(([label, kind, files], i) => (
              <div key={p.name + label} className={`dl-row${i === 0 ? " first" : ""}`}>
                <span>{i === 0 ? <><b className="acc">{p.name}</b> <span className="faint">{p.note}</span></> : null}</span>
                <span>{label} <span className="faint">{kind}</span></span>
                <span className="dl-files">
                  {files.map(([re, arch]) => {
                    const a = release.assets.find((x) => re.test(x.name));
                    return a ? (
                      <a key={a.name} href={dl(a.name)} title={a.name}>
                        ⤓ {arch}{a.size ? <span className="faint"> {fmtSize(a.size)}</span> : null}
                      </a>
                    ) : null;
                  })}
                </span>
              </div>
            )),
          )}
        </div>
        <p className="faint gap"># macOS: hand isn&apos;t notarized yet, so clear the download flag once, before the first open:</p>
        <div className="cmdline"><code>{XATTR}</code><Copy text={XATTR} /></div>
        <p className="faint">
          # checksums: SHA256SUMS-PLATFORM.txt on the <a href={`${site.github}/releases/tag/${release.tag}`}>release page</a>
        </p>
      </Block>

      <Block id="build" cmd="# or build it: C++26, a recent clang (Homebrew's llvm, clang 22) or MSVC" title="build from source">
        <div className="cmdline block"><pre>{BUILD}</pre><Copy text={BUILD} /></div>
      </Block>

      <Block id="links" cmd="cat LINKS" title="LINKS">
        <div className="kvs">
          <span className="acc b">docs</span><span><Link href="/docs/">handterm.org/docs</Link> <span className="faint">everything it does, and how it is built</span></span>
          <span className="acc b">source</span><span><a href={site.github}>github.com/1ay1/hand</a> <span className="faint">MIT</span></span>
          <span className="acc b">built on</span>
          <span>
            <a href="https://github.com/1ay1/toe">toe</a> <span className="faint">the VT engine</span> ·{" "}
            <a href="https://github.com/1ay1/mayag">mayag</a> <span className="faint">the GPU toolkit</span> ·{" "}
            <a href="https://github.com/1ay1/vibe">vibe</a> <span className="faint">the config format</span>
          </span>
          <span className="acc b">family</span>
          <span>
            <a href="https://xibe.ai">xibe</a> <span className="faint">the agent harness</span> ·{" "}
            <a href="https://zero.xibe.ai">zero</a> <span className="faint">persistent tabs</span>
          </span>
          <span className="acc b">terminal</span><span><button type="button" className="clip f2" data-clip="curl handterm.org">curl handterm.org</button> <span className="faint">this page, as ANSI text</span></span>
        </div>
      </Block>
    </>
  );
}
