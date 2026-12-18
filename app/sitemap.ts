import type { MetadataRoute } from "next";
import { release, site } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = release.date || undefined;
  return ["/", "/benchmarks/", "/releases/"].map((p) => ({ url: site.url + p, lastModified }));
}
