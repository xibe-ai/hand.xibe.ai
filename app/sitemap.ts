import type { MetadataRoute } from "next";
import { pages as docs } from "@/lib/docs";
import { release, site } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = release.date || undefined;
  const pages: [string, number, "weekly" | "monthly"][] = [
    ["/", 1, "weekly"],
    ["/benchmarks/", 0.8, "monthly"],
    ["/releases/", 0.6, "weekly"],
    ["/docs/", 0.9, "weekly"],
    ...docs.map((d): [string, number, "weekly"] => [d.href, 0.7, "weekly"]),
  ];
  return pages.map(([p, priority, changeFrequency]) => ({
    url: site.url + p,
    lastModified,
    changeFrequency,
    priority,
  }));
}
