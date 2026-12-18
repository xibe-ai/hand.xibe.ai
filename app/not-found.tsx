import Link from "next/link";

export default function NotFound() {
  return (
    <main className="notfound">
      <pre className="glass">
        <span style={{ color: "#62dcc8" }}>~ ❯ </span>cd this-page{"\n"}cd: no such file or directory: this-page
      </pre>
      <h1 style={{ margin: 0, fontSize: 32, letterSpacing: "-0.03em" }}>Nothing here.</h1>
      <p style={{ color: "var(--dim)" }}>
        Try <Link href="/">the home page</Link>, <Link href="/benchmarks/">the benchmarks</Link> or{" "}
        <Link href="/releases/">the release notes</Link>.
      </p>
    </main>
  );
}
