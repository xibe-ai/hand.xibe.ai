import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "hand",
    short_name: "hand",
    description: site.description,
    start_url: "/",
    display: "browser",
    background_color: "#06080c",
    theme_color: "#06080c",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
