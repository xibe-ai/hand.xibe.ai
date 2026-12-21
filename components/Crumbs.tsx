import { site } from "@/lib/site";

/** BreadcrumbList structured data for a subpage: Home > name. */
export function Crumbs({ name, path }: { name: string; path: string }) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "hand", item: site.url + "/" },
      { "@type": "ListItem", position: 2, name, item: site.url + path },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />;
}
