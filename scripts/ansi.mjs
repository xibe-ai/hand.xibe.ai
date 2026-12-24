// Markdown as 24-bit ANSI, for `curl handterm.org/docs/...`: the same tokens
// the web pages are made of (docs.mjs), wrapped to the terminal's 80 columns.

/** `$` is terminal.mjs's palette: b, dim, faint, teal, ink, link, width. */
export function renderer($) {
  const { b, dim, faint, teal, head, link, width } = $;

  // inline tokens -> words that carry their own style, so a wrap never splits one
  function words(tok) {
    const out = [];   // [text, styled] ; "\n" for a hard break
    let strong = 0, href = "", glue = false;
    const put = (text, style) => {
      for (const part of text.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { glue = false; continue; }
        let s = style(part);
        if (strong) s = b(s);
        if (href) s = link(href, s);
        if (glue && out.length && out.at(-1) !== "\n") out[out.length - 1] += s; else out.push(s);
        glue = true;
      }
    };
    for (const c of tok.children ?? []) {
      if (c.type === "text") put(c.content, (s) => (href ? teal(s) : s));
      else if (c.type === "code_inline") put(c.content, teal);
      else if (c.type === "softbreak") glue = false;
      else if (c.type === "hardbreak") { out.push("\n"); glue = false; }
      else if (c.type === "strong_open") strong++;
      else if (c.type === "strong_close") strong--;
      else if (c.type === "link_open") { const h = String(c.attrGet("href")); href = h.startsWith("/") ? $.site + h : h.startsWith("#") ? "" : h; }
      else if (c.type === "link_close") href = "";
    }
    return out;
  }
  function wrap(tok, w) {
    const lines = [""];
    let at = 0;
    for (const x of words(tok)) {
      if (x === "\n") { lines.push(""); at = 0; continue; }
      const n = width(x);
      if (at && at + 1 + n > w) { lines.push(""); at = 0; }
      lines[lines.length - 1] += (at ? " " : "") + x;
      at += (at ? 1 : 0) + n;
    }
    return lines;
  }

  function table(rows, w) {
    const cols = Math.max(...rows.map((r) => r.length));
    const widest = Array.from({ length: cols }, (_, c) => Math.max(1, ...rows.map((r) => (r[c] ? Math.max(...wrap(r[c], 9999).map(width)) : 0))));
    const room = w - 2 * (cols - 1);
    // the widest columns give way until the row fits
    const size = [...widest];
    while (size.reduce((a, x) => a + x, 0) > room) {
      const i = size.indexOf(Math.max(...size));
      if (size[i] <= 8) break;
      size[i]--;
    }
    const tall = widest.some((x, i) => x > size[i]);
    const out = [];
    rows.forEach((r, y) => {
      const cells = size.map((n, c) => (r[c] ? wrap(r[c], n) : [""]));
      const h = Math.max(...cells.map((c) => c.length));
      if (y === 0 && !cells.some((c) => c.join("").trim())) return;
      for (let l = 0; l < h; l++)
        out.push(cells.map((c, i) => { const s = c[l] ?? ""; return (y ? s : faint(s)) + " ".repeat(Math.max(0, size[i] - width(s))); }).join("  ").trimEnd());
      if (y === 0) out.push(faint("─".repeat(Math.min(w, size.reduce((a, x) => a + x, 0) + 2 * (cols - 1)))));
      else if (tall && y < rows.length - 1) out.push("");
    });
    return out;
  }

  return (tokens, W = 76) => {
    const L = [];
    const lists = [];     // { n } : null for bullets
    let bullet = "", quote = 0, row = null, rows = null;
    const push = (lines, tight) => {
      const pad = "  " + "  ".repeat(Math.max(0, lists.length - 1)) + (quote ? faint("│ ") : "");
      lines.forEach((l, i) => {
        const lead = lists.length ? (i === 0 && bullet ? teal(bullet) + " " : " ".repeat(lists.at(-1).w + 1)) : "";
        L.push((pad + lead + l).trimEnd());
      });
      bullet = "";
      if (!tight) L.push("");
    };
    tokens.forEach((t, i) => {
      const room = W - 2 * lists.length - (lists.at(-1)?.w ?? 0) - 2 * quote;
      switch (t.type) {
        case "bullet_list_open": lists.push({ n: null, w: 1 }); break;
        case "ordered_list_open": lists.push({ n: Number(t.attrGet("start") ?? 1), w: 2 }); break;
        case "bullet_list_close": case "ordered_list_close":
          lists.pop();
          if (!lists.length && L.at(-1) !== "") L.push("");
          break;
        case "list_item_open": { const l = lists.at(-1); bullet = l.n === null ? "•" : `${l.n++}.`; break; }
        case "blockquote_open": quote++; break;
        case "blockquote_close": quote--; break;
        case "hr": L.push("  " + faint("─".repeat(W)), ""); break;
        case "fence": case "code_block":
          // as it is, however wide: a diagram folded at 80 columns is noise
          for (const l of t.content.trimEnd().split("\n")) L.push("    " + " ".repeat(2 * lists.length) + dim(l));
          L.push("");
          break;
        case "tr_open": row = []; break;
        case "tr_close": rows.push(row); row = null; break;
        case "table_open": rows = []; break;
        case "table_close": push(table(rows, room)); rows = null; break;
        case "inline": {
          if (row) { row.push(t); break; }
          const p = tokens[i - 1];
          if (p?.type === "heading_open") {
            const text = wrap({ children: t.children.filter((c) => !/^(strong|link)/.test(c.type)) }, W - 4);
            for (const [n, l] of text.entries()) L.push("  " + head(l, Number(p.tag[1]), n));
            L.push("");
          } else push(wrap(t, room), p?.hidden);
        }
      }
    });
    return L;
  };
}
