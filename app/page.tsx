import Link from "next/link";
import { Copy } from "@/components/Copy";
import { DownloadButton } from "@/components/DownloadButton";
import { GlassWindow } from "@/components/GlassWindow";
import { bench, benchFacts, fmtSize, media, release, schemes, site, word, type Scheme } from "@/lib/site";

const XATTR = "xattr -dr com.apple.quarantine /Applications/hand.app";
const BUILD = `git clone --recursive https://github.com/1ay1/hand
cd hand
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target hand
./build/hand`;

const VIBE: [string, string][][] = [
  [["font", "k"], [" {", "p"]],
  [["  family ", "f"], ['"JetBrains Mono"', "s"]],
  [["  size ", "f"], ["14", "n"]],
  [["}", "p"]],
  [["colors", "k"], [" {", "p"]],
  [["  scheme ", "f"], ['"Catppuccin Mocha"', "s"]],
  [["}", "p"]],
  [["window", "k"], [" {", "p"]],
  [["  look ", "f"], ["glass", "n"]],
  [["}", "p"]],
  [["motion", "k"], [" {", "p"]],
  [["  effect ", "f"], ["pixiedust", "n"]],
  [["}", "p"]],
];

function Stat({ row, label }: { row: string; label: string }) {
  const f = benchFacts().rows.find((r) => r.name === row);
  if (!f) return null;
  const tie = f.nextV === f.hand;
  return (
    <div className="stat glass">
      <div className="stat-n">
        {f.hand}
        <small> ms</small>
      </div>
      <div className="stat-l">{label}</div>
      <div className="stat-c">
        {tie ? `tied first with ${f.next}` : `next best: ${f.next}, ${f.nextV} ms`} · <code>{row}</code>
      </div>
    </div>
  );
}

function Bars() {
  const { order } = benchFacts();
  const handG = order.find((o) => o.name === "hand")!.g;
  return (
    <div className="bars" role="table" aria-label="vtebench, every workload, against the fastest terminal at each">
      {order.map((o) => (
        <div key={o.name} className={`bar${o.name === "hand" ? " is-hand" : ""}`} role="row">
          <span className="bar-name" role="cell">{o.name}</span>
          <span className="bar-track" role="cell">
            <span className="bar-fill" style={{ width: `${Math.max((handG / o.g) * 100, 1.2)}%` }} />
          </span>
          <span className="bar-v" role="cell">{o.g.toFixed(2)}×</span>
        </div>
      ))}
    </div>
  );
}

function Table() {
  const t = bench.terminals;
  return (
    <div className="table-wrap">
      <table className="btable">
        <thead>
          <tr>
            <th>ms, lower is faster</th>
            {t.map((n) => <th key={n} className={n === "hand" ? "is-hand" : ""}>{n}</th>)}
          </tr>
        </thead>
        <tbody>
          {bench.rows.map((r) => (
            <tr key={r.name}>
              <td><code>{r.name}</code></td>
              {r.vals.map((v, i) => (
                <td key={i} className={`${v.best ? "best" : ""}${i === 0 ? " is-hand" : ""}`}>{v.v}</td>
              ))}
            </tr>
          ))}
          <tr className="gm">
            <td>× the fastest, geometric mean</td>
            {bench.geomean!.map((g, i) => <td key={i} className={i === 0 ? "is-hand best" : ""}>{g.toFixed(2)}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const PLATFORMS: { name: string; note: string; rows: [string, string, [RegExp, string][]][] }[] = [
  {
    name: "macOS",
    note: "macOS 15 or later",
    rows: [["hand.app", ".dmg", [[/macos-arm64\.dmg$/, "Apple silicon"], [/macos-x86_64\.dmg$/, "Intel"]]]],
  },
  {
    name: "Windows",
    note: "Windows 10 (1809) or later",
    rows: [
      ["Installer", "per user, no admin", [[/windows-x64-setup\.exe$/, "x64"], [/windows-arm64-setup\.exe$/, "ARM"]]],
      ["Portable", ".zip, one hand.exe", [[/windows-x64\.zip$/, "x64"], [/windows-arm64\.zip$/, "ARM"]]],
    ],
  },
  {
    name: "Linux",
    note: "Wayland, glibc 2.39 or later",
    rows: [
      ["Debian, Ubuntu", ".deb", [[/_amd64\.deb$/, "x86_64"], [/_arm64\.deb$/, "arm64"]]],
      ["Fedora, openSUSE", ".rpm", [[/x86_64\.rpm$/, "x86_64"], [/aarch64\.rpm$/, "aarch64"]]],
      ["Arch", ".pkg.tar.zst", [[/x86_64\.pkg\.tar\.zst$/, "x86_64"], [/aarch64\.pkg\.tar\.zst$/, "aarch64"]]],
      ["Any other", ".tar.gz", [[/linux-x86_64\.tar\.gz$/, "x86_64"], [/linux-aarch64\.tar\.gz$/, "aarch64"]]],
    ],
  },
];

export default function Home() {
  const f = benchFacts();
  const losses = f.rows.filter((r) => !r.handBest);
  const scroll = f.rows.filter((r) => r.name.startsWith("scrolling") && r.handBest);
  const ratio = (r: (typeof f.rows)[number]) => r.nextV / r.hand;
  const lo = Math.min(...scroll.map(ratio)), hi = Math.max(...scroll.map(ratio));
  const dl = (file: string) => `https://github.com/1ay1/hand/releases/download/${release.tag}/${file}`;

  return (
    <main>
      {/* ---------------------------------------------------------------- hero */}
      <section className="hero">
        <p className="eyebrow">
          <Link href="/releases/">hand {release.version} is out →</Link>
        </p>
        <h1>
          A terminal, <br className="br-lg" />
          and only a terminal.
        </h1>
        <p className="strap">
          Probably the most beautiful in the world. <em>Definitely the fastest.</em>
        </p>
        <p className="fine">
          Fastest at {f.wins} of vtebench&apos;s {f.total} workloads against {word(f.others)} other terminals.{" "}
          <Link href="/benchmarks/">See the benchmarks.</Link>
        </p>
        <div className="cta">
          <DownloadButton assets={release.assets} tag={release.tag} />
          <a className="btn btn-glass" href="#download">
            <span>All downloads</span>
            <small>macOS · Windows · Linux</small>
          </a>
        </div>
        <p className="fine dim">Free and open source, MIT · {release.tag}{release.date ? ` · ${release.date}` : ""}</p>
      </section>

      <section className="film">
        <div className="film-frame glass">
          <video src={media.demo} poster={media.demoPoster} autoPlay muted loop playsInline preload="metadata" width={1280} height={738}>
            <a href={media.demoFull}>Watch hand in motion</a>
          </video>
        </div>
        <p className="caption">
          52 seconds, unedited, every frame drawn by hand. <a href={media.demoFull}>Watch it sharp →</a>
        </p>
      </section>

      <section className="intro">
        <p>
          Most terminals make you choose: pretty, or fast. Pretty ones lag, fast ones look like 1985.{" "}
          <b>hand refuses to choose.</b> It is a GPU-drawn glass window where every pixel is considered, and it never
          makes you wait for it.
        </p>
      </section>

      {/* --------------------------------------------------------------- glass */}
      <section id="glass" className="sec">
        <div className="sec-head">
          <p className="kicker">beautiful</p>
          <h2>Glass, four ways. {schemes.count} schemes.</h2>
          <p>
            A translucent window over your desktop, blurred behind and lit at the rim. Pick a look, then arrow through
            every scheme hand ships, the whole iTerm2-Color-Schemes catalogue. This window is drawn with the same
            numbers hand uses.
          </p>
        </div>
        <GlassWindow featured={schemes.featured as Scheme[]} count={schemes.count} />
        <div className="grid3">
          <div className="feat">
            <h3>Type, done right</h3>
            <p>Sharp text at any size, real ligatures, Nerd Font icons, and a font picker that shows every monospace face on your machine.</p>
          </div>
          <div className="feat">
            <h3>A cursor that moves</h3>
            <p>It glides from cell to cell and leaves a soft trail. Add ripples, pixie dust or fireworks as you type, if that&apos;s your thing.</p>
          </div>
          <div className="feat">
            <h3>Motion everywhere</h3>
            <p>Tabs slide in, panes open from the edge, new output fades up. All of it eased, all of it optional.</p>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- speed */}
      <section id="speed" className="sec">
        <div className="sec-head">
          <p className="kicker">fast</p>
          <h2>Definitely the fastest.</h2>
          <p>
            On <a href="https://github.com/alacritty/vtebench">vtebench</a>, the throughput suite alacritty and foot
            publish, against {word(f.others)} other terminals on one machine, one font, one window size. hand is first at{" "}
            {word(f.wins)} of the {word(f.total)} workloads.
          </p>
        </div>
        <div className="stats">
          <Stat row="scrolling" label="a megabyte of output, a line at a time" />
          <Stat row="dense_cells" label="a busy screen, every cell its own colours" />
          <Stat row="unicode" label="46,607 different characters, most of them CJK" />
        </div>
        <div className="bench glass">
          <div className="bench-head">
            <h3>Every workload, against the fastest terminal at each</h3>
            <p>
              Time taken, × the fastest terminal at that workload, geometric mean over all {f.total}. 1.00 would be
              first at everything. Bars show speed relative to hand.
            </p>
          </div>
          <Bars />
          <details>
            <summary>the whole table, in milliseconds</summary>
            <Table />
          </details>
          <p className="bench-foot">
            Output a line at a time: {lo.toFixed(1)}–{hi.toFixed(1)}× faster than the next best.
            {losses.map((l) => (
              <span key={l.name}>
                {" "}The one hand isn&apos;t first at: <code>{l.name}</code> ({l.hand} ms; {l.next} {l.nextV}).
              </span>
            ))}{" "}
            <Link href="/benchmarks/">How it was measured, and how to run it yourself →</Link>
          </p>
        </div>
        <div className="grid3">
          <div className="feat">
            <h3>Floods never freeze it</h3>
            <p><code>cat</code> a huge file of anything, CJK included, and keys still land at once.</p>
          </div>
          <div className="feat">
            <h3>Drawn on the GPU</h3>
            <p>Every frame the display shows, with Metal on macOS.</p>
          </div>
          <div className="feat">
            <h3>1:1 trackpad scrolling</h3>
            <p>Follows your fingers and coasts out like the system&apos;s own, through scrollback of any length.</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ features */}
      <section id="features" className="sec">
        <div className="sec-head">
          <p className="kicker">smart</p>
          <h2>Everything a terminal should know.</h2>
        </div>
        <div className="shots">
          {([
            ["panes", "Tabs and splits", "The panes you're not in dim, and any pane can zoom to fill the tab."],
            ["minimap", "The minimap and the live tail", "Your whole history at the edge: hover to peek, click to jump. Scroll back while a build runs and its newest lines stay in view."],
            ["hints", "Hints", "Every URL, path and git hash on screen gets a label. Type it to open or copy, no mouse."],
            ["schemes", "Every setting, live", "Settings open in a tab and apply as you move. Schemes preview as you arrow through them."],
          ] as const).map(([k, t, d]) => (
            <figure key={k} className="shot">
              <div className="shot-img glass">
                <img src={media[k]} alt={`${t}: ${d}`} loading="lazy" width={1560} height={900} />
              </div>
              <figcaption>
                <b>{t}.</b> {d}
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="grid3">
          <div className="feat">
            <h3>Knows your shell</h3>
            <p>Every prompt marked in the gutter, failed commands in red. Jump prompt to prompt, copy a command&apos;s whole output in one key.</p>
          </div>
          <div className="feat">
            <h3>Guards your paste</h3>
            <p>A multi-line or risky paste (<code>sudo</code>, <code>rm -rf</code>, <code>curl | sh</code>, control characters) shows you every line first, flagged.</p>
          </div>
          <div className="feat">
            <h3>Find and copy mode</h3>
            <p>Search the scrollback, or walk it with vim keys. Select with the mouse and a small chip offers copy, find or open.</p>
          </div>
          <div className="feat">
            <h3>Speaks modern terminal</h3>
            <p>Kitty graphics and keyboard protocols, sixel, OSC 8 links, OSC 52 clipboard, OSC 133 prompts, synchronized output, undercurl.</p>
          </div>
          <div className="feat">
            <h3>Keys you already know</h3>
            <p><kbd>⌘T</kbd> <kbd>⌘D</kbd> <kbd>⌘F</kbd> on macOS, as in Terminal and iTerm. <kbd>ctrl+shift+…</kbd> on Linux and Windows, so plain <kbd>ctrl</kbd> always reaches your program.</p>
          </div>
          <div className="feat">
            <h3>macOS, Linux, Windows</h3>
            <p>One program on all three: Metal on the Mac, Wayland on Linux, ConPTY on Windows.</p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- only */}
      <section id="only" className="sec only">
        <div className="only-text">
          <p className="kicker">only a terminal</p>
          <h2>Open it and you get a shell, with nothing in the way.</h2>
          <p>
            No AI sidebar, no account, no workspace manager. Every setting is live in a settings tab and saved to{" "}
            <code>~/.config/hand/hand.vibe</code>, a plain text file you can also edit by hand.
          </p>
        </div>
        <div className="code-win glass" aria-label="an example hand.vibe">
          <div className="code-bar">
            <span>~/.config/hand/hand.vibe</span>
          </div>
          <pre>
            {VIBE.map((line, i) => (
              <div key={i}>
                {line.map(([t, k], j) => <span key={j} className={`v-${k}`}>{t}</span>)}
              </div>
            ))}
          </pre>
        </div>
      </section>

      {/* ------------------------------------------------------------ download */}
      <section id="download" className="sec">
        <div className="sec-head">
          <p className="kicker">download</p>
          <h2>hand {release.version}</h2>
          <p>
            {release.date ? `Released ${release.date}. ` : ""}
            <Link href="/releases/">What&apos;s new →</Link>
          </p>
        </div>
        <div className="dl">
          {PLATFORMS.map((p) => (
            <div key={p.name} className="dl-col glass">
              <h3>{p.name}</h3>
              <p className="dl-note">{p.note}</p>
              <ul>
                {p.rows.map(([label, kind, files]) => (
                  <li key={label}>
                    <div className="dl-what">
                      <span>{label}</span>
                      <small>{kind}</small>
                    </div>
                    <div className="dl-arch">
                      {files.map(([re, arch]) => {
                        const a = release.assets.find((x) => re.test(x.name));
                        return a ? (
                          <a key={a.name} href={dl(a.name)} title={`${a.name}${a.size ? ` · ${fmtSize(a.size)}` : ""}`}>
                            {arch}
                            {a.size ? <small>{fmtSize(a.size)}</small> : null}
                          </a>
                        ) : null;
                      })}
                    </div>
                  </li>
                ))}
              </ul>
              {p.name === "macOS" && (
                <div className="dl-tip">
                  <p>hand isn&apos;t notarized yet. Clear the download flag once, before the first open:</p>
                  <div className="cmd">
                    <code>{XATTR}</code>
                    <Copy text={XATTR} />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="build glass">
          <div>
            <h3>Or build it</h3>
            <p>C++26, with a recent clang (Homebrew&apos;s <code>llvm</code> on macOS, clang 22 on Linux) or MSVC.</p>
          </div>
          <div className="cmd cmd-block">
            <pre>{BUILD}</pre>
            <Copy text={BUILD} />
          </div>
        </div>
        <p className="fine dim center">
          Checksums: <code>SHA256SUMS-&lt;platform&gt;.txt</code> on the{" "}
          <a href={`${site.github}/releases/tag/${release.tag}`}>release page</a>.
        </p>
      </section>
    </main>
  );
}
