import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Block } from "@/components/Block";
import { Crumbs } from "@/components/Crumbs";
import { command, from, minutes, pages, summary } from "@/lib/docs";
import { site } from "@/lib/site";

type Params = { params: Promise<{ slug: string[] }> };
export const dynamicParams = false;
export const generateStaticParams = () => pages.map((p) => ({ slug: p.slug.split("/") }));

const find = async (params: Params["params"]) => {
  const slug = (await params).slug.join("/");
  return pages.findIndex((p) => p.slug === slug);
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = pages[await find(params)];
  if (!d) return {};
  return {
    title: `${d.title} · docs`,
    description: summary(d),
    alternates: { canonical: d.href },
    openGraph: { type: "article", url: d.href, title: `${d.title} · hand docs`, description: summary(d) },
  };
}

export default async function DocPage({ params }: Params) {
  const i = await find(params);
  const d = pages[i];
  if (!d) notFound();
  const prev = pages[i - 1], next = pages[i + 1];
  const hash = d.file === "README.md" ? `#${d.slug}` : "";
  return (
    <Block cmd={command(d)} title={d.title} now>
      <Crumbs name={d.title} path={d.href} />
      <article className="md doc">
        <h1>{d.title}</h1>
        <p className="doc-from">
          <a href={`${site.github}/blob/main/${d.file}${hash}`}>{d.file}</a> · main@{from.sha.slice(0, 7)}, {from.date} · {minutes(d)} min ·{" "}
          <a href={`${site.github}/edit/main/${d.file}`}>edit</a>
        </p>
        <div dangerouslySetInnerHTML={{ __html: d.html }} />
      </article>
      <nav className="doc-next" aria-label="more docs">
        {prev ? <Link href={prev.href} rel="prev"><span className="faint">←</span> {prev.title}</Link> : <span />}
        {next ? <Link href={next.href} rel="next">{next.title} <span className="faint">→</span></Link> : <span />}
      </nav>
    </Block>
  );
}
