import type { Metadata } from "next";
import { readDoc, render, splitTitle } from "@/lib/markdown";

const { title, body } = splitTitle(readDoc("benchmarks.md"));

export const metadata: Metadata = {
  title: "Benchmarks",
  description:
    "hand against alacritty, kitty, ghostty, wezterm, foot, rio, konsole, xterm, st and contour on vtebench: the numbers, how they were measured, and how to run them yourself.",
  alternates: { canonical: "/benchmarks/" },
};

export default function Benchmarks() {
  return (
    <main className="doc">
      <article className="glass">
        <p className="kicker doc-kicker">benchmarks</p>
        <h1>{title}</h1>
        <div dangerouslySetInnerHTML={{ __html: render(body) }} />
      </article>
    </main>
  );
}
