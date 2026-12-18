import fs from "node:fs";
import path from "node:path";
import MarkdownIt from "markdown-it";

// docs/*.md from the hand repo (copied into lib/generated/docs by
// scripts/prepare.mjs), rendered at build. Links into the repo (docs/...,
// src/...) point at GitHub; links between the pages the site has stay on it.
const DOCS = path.join(process.cwd(), "lib", "generated", "docs");
const GH = "https://github.com/1ay1/hand/blob/main/";

const md = new MarkdownIt({ html: true, linkify: true, typographer: false });

const local: Record<string, string> = {
  "docs/benchmarks.md": "/benchmarks/",
  "benchmarks.md": "/benchmarks/",
};

md.core.ruler.push("hand_links", (state) => {
  for (const tok of state.tokens) {
    for (const ch of tok.children ?? []) {
      if (ch.type !== "link_open") continue;
      const href = String(ch.attrGet("href") ?? "");
      if (/^[a-z]+:/i.test(href) || href.startsWith("#") || href.startsWith("/")) {
        if (/^https?:/.test(href)) ch.attrSet("rel", "noopener");
        continue;
      }
      const clean = href.replace(/^\.\//, "");
      ch.attrSet("href", local[clean] ?? GH + (clean.startsWith("docs/") || clean.includes("/") ? clean : "docs/" + clean));
    }
  }
});

/** A doc by its path under docs/ ("benchmarks.md", "releases/0.2.0.md"). */
export function readDoc(rel: string): string {
  return fs.readFileSync(path.join(DOCS, rel), "utf8");
}

export function render(src: string): string {
  return md.render(src);
}

/** The first `# heading` and the rest. */
export function splitTitle(src: string): { title: string; body: string } {
  const m = src.match(/^#\s+(.+)\n/);
  return m ? { title: m[1].trim(), body: src.slice(m[0].length) } : { title: "", body: src };
}
