import type { Metadata } from "next";
import { readDoc, render } from "@/lib/markdown";
import { release, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Release notes",
  description: "What changed in each release of hand.",
  alternates: { canonical: "/releases/" },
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
    <main className="doc">
      <article className="glass">
        <p className="kicker doc-kicker">release notes</p>
        <h1>What&apos;s new in hand</h1>
        {release.notes.map((v, i) => (
          <section key={v} className="rel" id={`v${v}`}>
            {i > 0 && <hr />}
            <p className="rel-meta">
              <a href={`${site.github}/releases/tag/v${v}`}>v{v}</a>
              {v === release.version && release.date ? ` · ${release.date} · latest` : ""}
            </p>
            <h2>hand {v}</h2>
            <div dangerouslySetInnerHTML={{ __html: render(body(v)) }} />
          </section>
        ))}
      </article>
    </main>
  );
}
