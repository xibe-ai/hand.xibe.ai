import type { Metadata } from "next";
import { Block } from "@/components/Block";
import { Crumbs } from "@/components/Crumbs";
import { readDoc, render } from "@/lib/markdown";
import { release, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Release notes",
  description: "What changed in each release of hand.",
  alternates: { canonical: "/releases/" },
  openGraph: { type: "article", url: "/releases/", title: "hand release notes" },
};

// The notes open with the tagline (bold) and a "## Download" table that the
// home page already has; here each release starts at what's new.
function body(v: string) {
  const src = readDoc(`releases/${v}.md`);
  return src
    .replace(/^(\*\*[^\n]*\*\*\\?\n)+\n?/, "")
    .replace(/## Download\n[^]*?(?=\n## )/, "")
    .replace(/## Install\n[^]*?(?=\n## )/, "");
}

export default function Releases() {
  return (
    <>
      <Crumbs name="Release notes" path="/releases/" />
      <Block cmd="git tag --sort=-v:refname" title="changelog" now delay={150}>
        {release.notes.map((v) => (
          <div key={v}>
            <a href={`#v${v}`} className="f3">v{v}</a>
            {v === release.version ? <span className="faint">  (latest{release.date ? `, ${release.date}` : ""})</span> : null}
          </div>
        ))}
      </Block>
      {release.notes.map((v, i) => (
        <Block key={v} id={`v${v}`} cmd={`glow docs/releases/${v}.md`} title={`hand ${v}`} now={i === 0} delay={700}>
          <article className="md">
            <h1>hand {v}</h1>
            <p className="faint">
              <a href={`${site.github}/releases/tag/v${v}`}>github.com/1ay1/hand/releases/tag/v{v}</a>
            </p>
            <div dangerouslySetInnerHTML={{ __html: render(body(v)) }} />
          </article>
        </Block>
      ))}
    </>
  );
}
