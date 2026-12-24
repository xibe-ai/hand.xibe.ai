import { DocsTree } from "@/components/DocsTree";
import { more, refs } from "@/lib/docs";

// A hand split: the repo's docs as a tree on the left, the open one beside it.
// The tree stays put while pages change under it.
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="docs">
      <DocsTree
        pages={refs()}
        more={[
          ...more.filter((m) => !m.file.startsWith("docs/releases/")).map((m) => ({ label: m.file.replace("docs/", ""), href: m.href })),
          { label: "releases/", href: "/releases/" },
        ]}
      />
      <div className="docs-page">{children}</div>
    </div>
  );
}
