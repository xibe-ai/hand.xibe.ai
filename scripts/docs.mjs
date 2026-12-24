// hand's docs, found rather than listed: nothing here names a page. Every
// `## section` of hand's README is a page, and so is every docs/**/*.md, so a
// doc added, renamed or removed in the hand repo is added, renamed or removed
// on the site by the next build. prepare.mjs calls collectDocs() and writes
// what it returns; terminal.mjs prints the same tokens for curl.

import fs from "node:fs";
import path from "node:path";
import MarkdownIt from "markdown-it";

const GH = "https://github.com/1ay1/hand";
const posix = path.posix;

// docs the site already shows elsewhere: linked and searched, not made twice
const ELSEWHERE = [
  [/^docs\/benchmarks\.md$/, () => "/benchmarks/"],
  [/^docs\/releases\/(\d[\w.]*)\.md$/, (m) => `/releases/#v${m[1]}`],
];
const elsewhere = (file) => {
  for (const [re, to] of ELSEWHERE) { const m = file.match(re); if (m) return to(m); }
  return null;
};

/** GitHub's heading ids, so a link that works there works here. */
export const slugify = (s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });   // README.md is a file, not a site in Moldova

/** An inline token's words, without the markup. */
export const plain = (tok) => (tok.children ?? []).map((c) =>
  c.type === "softbreak" || c.type === "hardbreak" ? " " : c.type === "text" || c.type === "code_inline" ? c.content : "").join("");

// ---- finding them -------------------------------------------------------------
function walk(repo, dir) {
  const out = [];
  const all = fs.readdirSync(path.join(repo, dir), { withFileTypes: true })
    .filter((e) => !/^[._]/.test(e.name))
    .sort((a, b) => Number(a.isDirectory()) - Number(b.isDirectory()) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
  for (const e of all) {
    const p = posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(repo, p));
    else if (/\.md$/i.test(e.name)) out.push(p);
  }
  return out;
}

/** The text split at its `## ` headings, fences left alone: [title, body][]; the first has no title. */
function sections(src) {
  const out = [["", []]];
  let fence = "";
  for (const line of src.split("\n")) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) fence = fence ? (f[1].startsWith(fence) ? "" : fence) : f[1];
    const h = !fence && line.match(/^##\s+(.+?)\s*#*$/);
    if (h) out.push([h[1], []]);
    else out.at(-1)[1].push(line);
  }
  return out.map(([t, l]) => [t, l.join("\n").trim()]);
}

const h1 = (src) => {
  const m = src.match(/^\s*#\s+(.+)\n/);
  return m ? [m[1].trim(), src.slice(m[0].length)] : ["", src];
};

/** external/toe -> its own repo, as .gitmodules has it. */
function submodules(repo) {
  let src = "";
  try { src = fs.readFileSync(path.join(repo, ".gitmodules"), "utf8"); } catch {}
  return [...src.matchAll(/path\s*=\s*(\S+)[^[]*?url\s*=\s*(\S+)/g)]
    .map((m) => [m[1], m[2].replace(/^git@github\.com:/, "https://github.com/").replace(/\.git$/, "")]);
}

// ---- links and images -----------------------------------------------------------
/** What a relative path in `file` means on the site: a page, a file on GitHub. */
export function resolver(links, modules) {
  return (href, file) => {
    if (/^([a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(href)) return href;
    const [rel, hash = ""] = href.split("#");
    const to = rel ? posix.normalize(posix.join(posix.dirname(file), decodeURI(rel))) : file;
    if (to === "README.md") return links[`README.md#${hash}`] ?? "/docs/";
    if (!rel) return href;
    if (links[to]) return links[to].includes("#") || !hash ? links[to] : `${links[to]}#${hash}`;
    for (const [dir, url] of modules)
      if (to === dir || to.startsWith(dir + "/")) return to === dir ? url : `${url}/blob/HEAD/${to.slice(dir.length + 1)}${hash && "#" + hash}`;
    return `${GH}/blob/main/${to}${hash && "#" + hash}`;
  };
}

/** The page's tokens with links resolved and every section given an id. */
export function parse(page, link, image = (s) => s) {
  const tokens = md.parse(page.md, {});
  const headings = [];
  const seen = new Map();
  const id = (text) => {
    const s = slugify(text) || "section", n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    return n ? `${s}-${n}` : s;
  };
  // hand's README has no ### but opens its points with **a bold lead.**: on a
  // page with no headings those are the sections
  const leads = !tokens.some((t) => t.type === "heading_open");
  tokens.forEach((t, i) => {
    if (t.type === "heading_open") {
      const text = plain(tokens[i + 1]), hid = id(text), level = Number(t.tag[1]);
      t.attrSet("id", hid);
      t.attrSet("data-title", text);
      t.meta = { id: hid };
      headings.push({ id: hid, text, level });
    } else if (leads && t.type === "paragraph_open" && (t.level === 0 || t.level === 2)) {
      const kids = (tokens[i + 1].children ?? []).filter((c) => c.type !== "text" || c.content);
      if (kids[0]?.type === "strong_open") {
        const end = kids.findIndex((c) => c.type === "strong_close");
        const text = plain({ children: kids.slice(1, end) }).replace(/^[.\s]+|[.,:;\s]+$/g, "");
        if (text && text.length <= 64) {
          const hid = id(text), on = t.level === 2 && tokens[i - 1]?.type === "list_item_open" ? tokens[i - 1] : t;
          on.attrSet("id", hid);
          on.attrSet("data-title", text);
          on.meta = { id: hid };
          headings.push({ id: hid, text, level: 2 });
        }
      }
    }
    for (const c of t.children ?? []) {
      if (c.type === "link_open") {
        const to = link(String(c.attrGet("href")), page.file);
        c.attrSet("href", to);
        if (/^https?:/.test(to)) c.attrSet("rel", "noopener");
      } else if (c.type === "image") { c.attrSet("src", image(String(c.attrGet("src")), page.file)); c.attrSet("loading", "lazy"); }
      else if (c.type === "html_inline") c.content = html(c.content);
    }
    if (t.type === "html_block") t.content = html(t.content);
  });
  function html(s) {
    return s.replace(/<img\b/gi, '<img loading="lazy"')
      .replace(/\b(src|href)="([^"]*)"/gi, (_, a, v) => `${a}="${esc(a.toLowerCase() === "src" ? image(v, page.file) : link(v, page.file))}"`);
  }
  return { tokens, headings };
}

// ---- code -------------------------------------------------------------------------
const span = (k, s) => `<span class="v-${k}">${esc(s)}</span>`;
const paint = (code, re, kinds) => {
  let out = "", at = 0;
  for (const m of code.matchAll(re)) {
    const k = kinds.find((n) => m.groups[n] !== undefined);
    out += esc(code.slice(at, m.index)) + span(k, m[0]);
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
};
const KINDS = ["m", "s", "k", "f", "n", "p"];
/** Colours in the scheme being worn: hand.vibe, sh and C++; anything else (diagrams) is left as it is. */
function paintCode(lang, code) {
  if (/^(sh|bash|zsh|shell|console)$/.test(lang)) return paint(code, /(?<m>(?<=^|\s)#.*)|(?<s>"[^"\n]*"|'[^'\n]*')|(?<k>^\s*(?:\$ )?[\w./-]+)|(?<f>(?<=\s)--?[\w-]+)/gm, KINDS);
  if (/^(c|cc|cpp|c\+\+|hpp|h)$/.test(lang))
    return paint(code, /(?<m>\/\/.*|\/\*[^]*?\*\/)|(?<s>"(?:[^"\\\n]|\\.)*")|(?<k>\b(?:auto|bool|case|class|concept|const|consteval|constexpr|co_await|co_return|co_yield|else|enum|explicit|for|if|int|namespace|noexcept|operator|private|public|requires|return|static|struct|switch|template|typename|union|using|variant|void|while)\b)|(?<n>\b\d[\w.']*)/g, KINDS);
  if (lang === "vibe" || (!lang && /^[a-z_]+ \{$/m.test(code) && !/[─│▼→]/.test(code)))
    return paint(code, /(?<m>#(?![0-9a-fA-F]{6}\b).*)|(?<s>"[^"\n]*")|(?<k>^[a-z_]+(?= \{))|(?<f>^\s+[a-z_]+(?= ))|(?<n>\b\d[\d.]*\b)|(?<p>[{}])/gm, KINDS);
  return esc(code);
}
const anchor = (t) => (t.meta?.id ? `<a class="anchor" href="#${esc(t.meta.id)}" aria-label="link to this section">#</a>` : "");
md.renderer.rules.fence = (toks, i) => {
  const lang = toks[i].info.trim().split(/\s+/)[0].toLowerCase();
  return `<div class="code"><button type="button" class="copy" data-copy>copy</button><pre><code>${paintCode(lang, toks[i].content)}</code></pre></div>\n`;
};
md.renderer.rules.table_open = () => '<div class="tbl"><table>\n';
md.renderer.rules.table_close = () => "</table></div>\n";
// the link to a section: after a heading's words, in the margin of a list item
md.renderer.rules.heading_close = (toks, i, o, e, self) => anchor(toks[i - 2]) + self.renderToken(toks, i, o);
for (const kind of ["list_item_open", "paragraph_open"]) {
  const was = md.renderer.rules[kind];
  md.renderer.rules[kind] = (toks, i, o, e, self) => (was ? was(toks, i, o, e, self) : self.renderToken(toks, i, o)) + (toks[i].hidden ? "" : anchor(toks[i]));
}

/** The words under each heading, for the search: [id, heading, text][]. */
function searchable(tokens) {
  const out = [["", "", []]];
  const ids = new Map();
  tokens.forEach((t, i) => {
    if (t.meta?.id) out.push([t.meta.id, t.attrGet("data-title"), []]);
    if (t.type === "inline" && tokens[i - 1]?.type !== "heading_open") {
      const cell = /^t[hd]_open$/.test(tokens[i - 1]?.type ?? "");
      const l = out.at(-1)[2], s = plain(t).trim();
      if (!s) return;
      if (cell && ids.get("row") && l.length) l[l.length - 1] += "  " + s; else l.push(s);
      ids.set("row", cell);
    } else if (t.type === "tr_open") ids.set("row", false);
    else if (t.type === "fence" || t.type === "code_block") out.at(-1)[2].push(t.content.trimEnd());
  });
  return out.map(([a, b, l]) => [a, b, l.join("\n")]).filter(([a, , l]) => a || l);
}

function describe(tokens) {
  const i = tokens.findIndex((t) => t.type === "paragraph_open");
  const s = i < 0 ? "" : plain(tokens[i + 1]).replace(/\s+/g, " ").trim();
  if (s.length <= 170) return s;
  const cut = s.slice(0, 170), stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(": "));
  return stop > 60 ? cut.slice(0, stop + 1).replace(/:$/, ".") : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

/**
 * Every doc in the repo. `image(path)` publishes a picture and says where.
 * -> { pages, more, links, modules, search }
 */
export function collectDocs(repo, { image, say = () => {} }) {
  const read = (p) => fs.readFileSync(path.join(repo, p), "utf8");
  const files = walk(repo, "docs");
  const modules = submodules(repo);
  const links = {};
  const pages = [], more = [];

  for (const file of files) {
    const at = elsewhere(file);
    if (at) { links[file] = at; more.push({ file, href: at, src: read(file) }); continue; }
    const slug = file.replace(/^docs\//, "").replace(/\.md$/i, "").split("/").map(slugify).join("/");
    const [title, body] = h1(read(file));
    links[file] = `/docs/${slug}/`;
    pages.push({ slug, href: links[file], file, label: posix.basename(file), dir: posix.dirname(file), title: title || posix.basename(file, ".md"), md: body });
  }

  // the README's sections come first, in its order. A docs/ file of the same
  // name wins (that's the longer one); a line or two (License) isn't a page.
  const [intro, ...parts] = sections(read("README.md"));
  const guide = [];
  for (const [title, body] of parts) {
    const slug = slugify(title);
    const file = pages.find((p) => p.slug === slug);
    if (file) { links[`README.md#${slug}`] = file.href; say(`docs: ${file.file} stands in for the README's "${title}"`); continue; }
    if (body.length < 160) { links[`README.md#${slug}`] = `${GH}#${slug}`; continue; }
    links[`README.md#${slug}`] = `/docs/${slug}/`;
    guide.push({ slug, href: `/docs/${slug}/`, file: "README.md", label: title, dir: "README.md", title, md: body });
  }
  pages.unshift(...guide);

  // the README's opening words, after the logo and badges
  const words = intro[1].split(/^---+$/m).at(-1).trim();
  const home = { slug: "", href: "/docs/", file: "README.md", label: "docs", dir: "", title: "hand's docs", md: words.startsWith("<") ? "" : words };

  const link = resolver(links, modules);
  const pic = (src, file) => {
    if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(src)) return src;
    const p = posix.normalize(posix.join(posix.dirname(file), decodeURI(src.split(/[?#]/)[0])));
    return fs.existsSync(path.join(repo, p)) ? image(p) : `${GH}/raw/main/${p}`;
  };

  const search = [];
  for (const p of [home, ...pages]) {
    const { tokens, headings } = parse(p, link, pic);
    p.headings = headings.filter((h) => h.level === 2 || h.level === 3);
    p.html = md.renderer.render(tokens, md.options, {});
    p.desc = describe(tokens);
    p.words = p.md.split(/\s+/).length;
    if (p !== home) for (const [hid, head, text] of searchable(tokens)) search.push([p.href + (hid && `#${hid}`), p.title, head, text]);
  }
  for (const m of more) {
    const [title, body] = h1(m.src);
    const rel = m.file.match(/releases\/(.+)\.md$/);
    // every release note opens with the same download table: not worth finding
    const text = rel ? body.replace(/## (Download|Install)\n[^]*?(?=\n## )/g, "") : body;
    const { tokens } = parse({ file: m.file, md: text }, link);
    m.title = rel ? `hand ${rel[1]}` : title;
    for (const [, head, t] of searchable(tokens)) search.push([m.href, m.title, head, t]);
    delete m.src;
  }
  return { home, pages, more, links, modules, search };
}
