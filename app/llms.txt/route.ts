import { pages } from "@/lib/docs";
import { bench, benchFacts, release, site, word } from "@/lib/site";

export const dynamic = "force-static";

// For assistants and crawlers: what hand is, in plain text, from the same data.
export function GET() {
  const f = benchFacts();
  const t = bench.terminals;
  const lines = [
    `# hand`,
    ``,
    `> ${site.tagline} ${site.strap}`,
    ``,
    `hand is a GPU-drawn glass terminal emulator for macOS, Linux and Windows, written in C++26. MIT licensed. Latest release: ${release.tag}${release.date ? ` (${release.date})` : ""}.`,
    `Source: ${site.github}`,
    ``,
    `## Speed (vtebench, median ms, lower is faster)`,
    ``,
    `Fastest at ${f.wins} of ${f.total} workloads against ${word(f.others)} other terminals (${t.slice(1).join(", ")}).`,
    `Geometric mean, × the fastest terminal at each workload: ${f.order.map((o) => `${o.name} ${o.g.toFixed(2)}`).join(", ")}.`,
    ...bench.rows.map((r) => `- ${r.name}: ${r.vals.map((v, i) => `${t[i]} ${v.v}`).join(", ")}`),
    `Method: ${site.url}/benchmarks/`,
    ``,
    `## Features`,
    ``,
    `- Glass: translucent, blurred, lit at the rim; four looks (solid, glass, frosted, clear)`,
    `- 913 colour schemes (iTerm2-Color-Schemes), previewed live`,
    `- 1:1 trackpad scrolling, a scrollback minimap, a live tail`,
    `- Tabs and splits, hints, find and copy mode, a paste guard, shell integration (OSC 133)`,
    `- Kitty graphics and keyboard protocols, sixel, OSC 8, OSC 52, synchronized output`,
    `- Settings live in a tab, saved to ~/.config/hand/hand.vibe`,
    ``,
    `## Pages`,
    ``,
    `- [Home](${site.url}/)`,
    `- [Benchmarks](${site.url}/benchmarks/)`,
    `- [Release notes](${site.url}/releases/)`,
    ``,
    `## Docs`,
    ``,
    `All of them in one file: ${site.url}/llms-full.txt`,
    ``,
    ...pages.map((d) => `- [${d.title}](${site.url}${d.href}): ${d.desc}`),
    ``,
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
