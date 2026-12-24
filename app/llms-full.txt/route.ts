import { from, pages } from "@/lib/docs";
import { site } from "@/lib/site";

export const dynamic = "force-static";

// Every doc as the markdown it was written in, one after another.
export function GET() {
  const parts = pages.map((d) => `# ${d.title}\n\nSource: ${site.url}${d.href}\n\n${d.md.trim()}\n`);
  return new Response(`<!-- hand's docs, from ${site.github} at ${from.sha.slice(0, 7)} (${from.date}) -->\n\n${parts.join("\n")}`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
