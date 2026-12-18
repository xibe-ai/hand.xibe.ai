import Link from "next/link";
import { release, site } from "@/lib/site";

export function SiteNav() {
  return (
    <header className="nav">
      <div className="nav-in">
        <Link href="/" className="brand" aria-label="hand, home">
          <img src="/icon.png" alt="" width={26} height={26} />
          <span>hand</span>
        </Link>
        <nav aria-label="sections">
          <Link href="/#glass">glass</Link>
          <Link href="/#speed">speed</Link>
          <Link href="/#features">features</Link>
          <Link href="/#download">download</Link>
          <Link href="/releases/" className="hide-sm">releases</Link>
          <a href={site.github} className="gh">
            github <span className="ver">{release.tag}</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="foot-in">
        <div className="foot-brand">
          <img src="/icon.png" alt="" width={36} height={36} />
          <div>
            <b>hand</b>
            <span>{site.tagline}</span>
          </div>
        </div>
        <div className="foot-cols">
          <div>
            <h4>hand</h4>
            <Link href="/#download">download</Link>
            <Link href="/releases/">release notes</Link>
            <Link href="/benchmarks/">benchmarks</Link>
            <a href={site.github}>source</a>
          </div>
          <div>
            <h4>built on</h4>
            <a href="https://github.com/1ay1/toe">toe, the VT engine</a>
            <a href="https://github.com/1ay1/mayag">mayag, the GPU toolkit</a>
            <a href="https://github.com/1ay1/vibe">vibe, the config format</a>
          </div>
          <div>
            <h4>family</h4>
            <a href="https://xibe.ai">xibe, the agent harness</a>
            <a href="https://zero.xibe.ai">zero, persistent tabs</a>
          </div>
        </div>
      </div>
      <p className="foot-note">
        MIT licensed · {release.tag} · every number on this page comes from{" "}
        <Link href="/benchmarks/">the benchmarks</Link>, measured, not estimated
      </p>
    </footer>
  );
}
