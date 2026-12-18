/**
 * One command and its output, as hand draws a prompt: the cwd, the branch,
 * the arrow, a mark in the gutter (hand marks every prompt, OSC 133). The
 * command types itself out when the block scrolls in (TypeOnView adds .go;
 * `now` blocks type on load) and the output follows. Everything is in the
 * HTML, so readers, search engines and no-JS visitors get it all at once.
 */
export function Block({
  cmd, id, title, now, delay = 0, cwd = "~/hand", branch = "main", children, className = "",
}: {
  cmd: string; id?: string; title?: string; now?: boolean; delay?: number; cwd?: string; branch?: string;
  children?: React.ReactNode; className?: string;
}) {
  const chars = [...cmd];
  return (
    <section
      id={id}
      className={`blk${now ? " now" : ""} ${className}`}
      data-title={title ?? cmd}
      style={{ "--n": chars.length, "--delay": `${delay}ms` } as React.CSSProperties}
    >
      <div className="ps1">
        <span className="p-cwd">{cwd}</span>
        {branch && <span className="p-git"> {branch}</span>}
        <span className="p-arrow"> ❯ </span>
        <span className="sr-only">{cmd}</span>
        <span className="cmd" aria-hidden="true">
          {chars.map((c, i) => (
            <span key={i} className="c" style={{ "--i": i } as React.CSSProperties}>{c}</span>
          ))}
        </span>
        {/* zsh's RPROMPT: the exit status and when it ran (TypeOnView stamps it) */}
        <span className="rp" aria-hidden="true"><span className="f2">✓</span> <span className="rp-t" /></span>
      </div>
      {children !== undefined && <div className="out">{children}</div>}
    </section>
  );
}

/** A command name the shell knows: click it and it runs. */
export function Run({ c, children }: { c: string; children?: React.ReactNode }) {
  return (
    <button type="button" className="run" data-run={c} title={`run: ${c}`}>
      {children ?? c}
    </button>
  );
}
