import type { Metadata } from "next";
import { Block } from "@/components/Block";
import { Crumbs } from "@/components/Crumbs";
import { readDoc, render, splitTitle } from "@/lib/markdown";

const { title, body } = splitTitle(readDoc("benchmarks.md"));

export const metadata: Metadata = {
  title: "Benchmarks: hand vs alacritty, kitty, ghostty, wezterm",
  description:
    "hand against alacritty, kitty, ghostty, wezterm, foot, rio, konsole, xterm, st and contour on vtebench: the numbers, how they were measured, and how to run them yourself.",
  alternates: { canonical: "/benchmarks/" },
  openGraph: { type: "article", url: "/benchmarks/", title: "Terminal benchmarks: hand vs alacritty, kitty, ghostty, wezterm" },
};

export default function Benchmarks() {
  return (
    <Block cmd="glow docs/benchmarks.md" cwd="~/hand" title="benchmarks.md" now delay={150}>
      <article className="md">
        <Crumbs name="Benchmarks" path="/benchmarks/" />
        <h1>{title}</h1>
        <div dangerouslySetInnerHTML={{ __html: render(body) }} />
      </article>
    </Block>
  );
}
