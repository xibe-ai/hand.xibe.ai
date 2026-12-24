import type { Metadata } from "next";
import Link from "next/link";
import { Block } from "@/components/Block";
import { Crumbs } from "@/components/Crumbs";
import { FindButton } from "@/components/DocsFind";
import { from, home, minutes, pages, type Doc } from "@/lib/docs";
import { release, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs",
  description: "How to use hand, and how it is built: ssh, tabs and panes, keys, settings, install, architecture. Read from the hand repo on every push.",
  alternates: { canonical: "/docs/" },
  openGraph: { type: "website", url: "/docs/", title: "hand docs" },
};

export default function DocsHome() {
  const dirs = [...new Set(pages.map((p) => p.dir))].map((dir) => [dir, pages.filter((p) => p.dir === dir)] as [string, Doc[]]);
  return (
    <>
      <Crumbs name="Docs" path="/docs/" />
      <Block cmd="glow README.md | head" title="docs" now>
        <article className="md doc">
          <h1>{home.title}</h1>
          <div dangerouslySetInnerHTML={{ __html: home.html }} />
          <p className="doc-from">
            Read from <a href={`${site.github}/commit/${from.sha}`}>main@{from.sha.slice(0, 7)}</a> ({from.date}), which may be
            ahead of the latest release, <Link href="/releases/">{release.tag}</Link>. In a terminal: <code>curl handterm.org/docs</code>
          </p>
          <FindButton />
        </article>
      </Block>
      {dirs.map(([dir, list], i) => (
        <Block key={dir} cmd={dir === "README.md" ? "grep '^## ' README.md" : `head -3 ${dir}/*.md`} title={dir} now={i === 0} delay={200}>
          <ul className="doc-list">
            {list.map((p) => (
              <li key={p.slug}>
                <Link href={p.href}>
                  <b>{p.title}</b> <span className="faint">{minutes(p)} min</span>
                  <span className="doc-desc">{p.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      ))}
    </>
  );
}
