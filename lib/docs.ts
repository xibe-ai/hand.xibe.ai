import docs from "./generated/docs.json";

// The docs as scripts/docs.mjs found them in the hand repo. No page is named
// here or anywhere else in the site: a new docs/*.md there is a new page.
export type Heading = { id: string; text: string; level: number };
export type Doc = {
  slug: string; href: string; file: string; label: string; dir: string; title: string;
  html: string; md: string; desc: string; words: number; headings: Heading[];
};
/** What the tree, the search and the shell need of a page. */
export type DocRef = Pick<Doc, "slug" | "href" | "label" | "dir" | "title" | "headings">;

export const home = docs.home as unknown as Doc;
export const pages = docs.pages as unknown as Doc[];
export const more = docs.more as { file: string; href: string; title: string }[];
export const from = { sha: docs.sha, date: docs.date };
export const links = docs.links as Record<string, string>;

export const refs = (): DocRef[] => pages.map(({ slug, href, label, dir, title, headings }) => ({ slug, href, label, dir, title, headings }));
/** The command that would show it in a terminal. */
export const command = (d: Doc) => `glow ${d.file}${d.file === "README.md" && d.slug ? "#" + d.slug : ""}`;
export const minutes = (d: Doc) => Math.max(1, Math.round(d.words / 220));
/** Search engines cut a description at about 160 characters. */
export const summary = (d: Doc) => d.desc || `${d.title}: from hand's docs.`;
