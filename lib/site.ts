import bench from "./generated/bench.json";
import release from "./generated/release.json";
import media from "./generated/media.json";
import schemes from "./generated/schemes.json";

export const site = {
  url: "https://hand.xibe.ai",
  name: "hand",
  github: "https://github.com/1ay1/hand",
  tagline: "A terminal, and only a terminal.",
  strap: "Probably the most beautiful in the world. Definitely the fastest.",
  description:
    "hand is a GPU-drawn glass terminal for macOS, Linux and Windows: the fastest at 11 of vtebench's 12 workloads, 913 colour schemes, 1:1 trackpad scrolling, tabs, splits and hints. A terminal, and only a terminal.",
};

export type Bench = typeof bench;
export { bench, release, media, schemes };

/** A scheme as prepare.mjs writes it: name, light, paper, ink, cursor, selection, accent, 16 ANSI. */
export type Scheme = [string, number, string, string, string, string, string, ...string[]];

export function fmtSize(bytes: number): string {
  if (!bytes) return "";
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/** The workloads hand wins, the ones it doesn't, and the runner-up of each. */
export function benchFacts() {
  const t = bench.terminals;
  const rows = bench.rows.map((r) => {
    const hand = r.vals[0].v;
    let next = -1;
    for (let i = 1; i < t.length; i++) if (next < 0 || r.vals[i].v < r.vals[next].v) next = i;
    const ties = t.filter((_, i) => i > 0 && r.vals[i].v === r.vals[next].v);
    const nextNames = ties.length > 1 ? ties.slice(0, -1).join(", ") + " and " + ties[ties.length - 1] : ties[0];
    return { name: r.name, hand, handBest: r.vals[0].best, next: nextNames, nextV: r.vals[next].v, vals: r.vals };
  });
  const order = t.map((name, i) => ({ name, g: bench.geomean![i] })).sort((a, b) => a.g - b.g);
  return { rows, order, wins: bench.wins[0], total: bench.rows.length, others: t.length - 1 };
}

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const word = (n: number) => words[n] ?? String(n);
