"use client";

// The left pane: the hand repo's docs, drawn as `tree` would. The open page
// unfolds its own headings, and the one being read is lit as you scroll.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FindButton } from "@/components/DocsFind";
import type { DocRef } from "@/lib/docs";

const norm = (p: string) => p.replace(/\/$/, "") || "/";

export function DocsTree({ pages, more }: { pages: DocRef[]; more: { label: string; href: string }[] }) {
  const path = norm(usePathname());
  const [open, setOpen] = useState(false);   // on a phone the tree folds away
  const [at, setAt] = useState("");
  const box = useRef<HTMLElement>(null);
  const here = pages.find((p) => norm(p.href) === path);

  // which section is being read
  useEffect(() => {
    setOpen(false);
    setAt("");
    const els = here ? here.headings.map((h) => document.getElementById(h.id)).filter((e): e is HTMLElement => !!e) : [];
    if (!els.length) return;
    let raf = 0;
    // a section asked for by name is the one being read until the reader
    // scrolls: near the page's end it can't come up to the line
    let asked = "";
    const pick = () => {
      raf = 0;
      if (asked) { setAt(asked); return; }
      // the line sinks to the bottom over the last screenful, so the last
      // sections get their turn too
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      const line = Math.max(innerHeight * 0.35, innerHeight - left);
      let id = "";
      for (const e of els) if (e.getBoundingClientRect().top < line) id = e.id;
      setAt(id);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(pick); };
    const ask = (hash: string) => { asked = els.find((e) => `#${e.id}` === hash)?.id ?? ""; kick(); };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (a && a.hash && a.pathname === location.pathname) ask(a.hash);
    };
    const free = () => { if (asked) { asked = ""; kick(); } };
    const FREE = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    ask(location.hash);
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    addEventListener("click", onClick);
    FREE.forEach((n) => addEventListener(n, free, { passive: true }));
    return () => {
      removeEventListener("scroll", kick); removeEventListener("resize", kick); removeEventListener("click", onClick);
      FREE.forEach((n) => removeEventListener(n, free));
      cancelAnimationFrame(raf);
    };
  }, [here]);

  // keep the lit row in sight, moving the pane only when it has left it
  useEffect(() => {
    const pane = box.current, row = pane?.querySelector<HTMLElement>(at ? ".dt-h.on" : ".dt-f.on");
    if (!pane || !row || pane.scrollHeight <= pane.clientHeight) return;
    const p = pane.getBoundingClientRect(), r = row.getBoundingClientRect();
    if (r.top < p.top + 20 || r.bottom > p.bottom - 20) pane.scrollTop += r.top - p.top - p.height / 3;
  }, [at, path]);

  // the sections under the open page: all the ##, and the ### of the one being read
  const heads = here?.headings ?? [];
  const i = heads.findIndex((h) => h.id === at);
  let parent = i;
  while (parent >= 0 && heads[parent].level > 2) parent--;
  const shown = heads.filter((h, n) => {
    if (h.level === 2) return true;
    let up = n;
    while (up >= 0 && heads[up].level > 2) up--;
    return up === parent;
  });

  const file = (p: DocRef) => {
    const on = p === here;
    return (
      <li key={p.slug}>
        <Link href={p.href} className={`dt-f${on ? " on" : ""}`} aria-current={on ? "page" : undefined} title={p.title}>{p.label}</Link>
        {on && shown.length > 0 && (
          <ul>
            {shown.map((h) => (
              <li key={h.id} className={h.level > 2 ? "deep" : undefined}>
                <a href={`#${h.id}`} className={`dt-h${h.id === at ? " on" : ""}`} aria-current={h.id === at ? "true" : undefined} title={h.text} onClick={() => setOpen(false)}>{h.text}</a>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };
  const dirs = [...new Set(pages.map((p) => p.dir))];
  const under = (dir: string) => pages.filter((p) => p.dir === dir).map(file);
  const nested = dirs.filter((d) => d.startsWith("docs/"));

  return (
    <>
      <button type="button" className="dt-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="docs-tree">
        <span className="p-arrow">{open ? "▾" : "▸"}</span> <span className="f4">docs/</span>{here ? here.label : ""}
      </button>
      <aside id="docs-tree" ref={box} className={`docs-tree${open ? " open" : ""}`} aria-label="docs">
        <FindButton />
        <nav className="dt">
          <Link href="/docs/" className={`dt-d${path === "/docs" ? " on" : ""}`}>README.md</Link>
          <ul>{under("README.md")}</ul>
          <span className="dt-d">docs/</span>
          <ul>
            {under("docs")}
            {more.map((m) => <li key={m.href}><Link href={m.href} className="dt-f">{m.label}</Link></li>)}
            {nested.map((d) => (
              <li key={d}><span className="dt-d">{d.slice(5)}/</span><ul>{under(d)}</ul></li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
