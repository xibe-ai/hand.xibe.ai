import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./site.css";
import { SiteFooter, SiteNav } from "@/components/Chrome";
import { Vim } from "@/components/Vim";
import { release, site } from "@/lib/site";
import { THEME_BOOT } from "@/lib/theme";

const sans = Inter({ subsets: ["latin"], display: "swap", variable: "--font-sans" });
const mono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07090d",
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `hand: ${site.tagline.replace(/\.$/, "")}`,
    template: "%s · hand",
  },
  description: site.description,
  applicationName: "hand",
  keywords: [
    "hand", "terminal", "terminal emulator", "fastest terminal", "GPU terminal", "glass terminal",
    "macOS terminal", "Linux terminal", "Windows terminal", "vtebench", "alacritty alternative",
    "kitty alternative", "ghostty alternative", "wezterm alternative", "iTerm2 alternative",
  ],
  authors: [{ name: "Ayush Bhat", url: site.github }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: site.url,
    title: `hand: ${site.tagline}`,
    description: site.strap,
    siteName: "hand",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `hand: ${site.tagline}`,
    description: site.strap,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: THEME_BOOT may put a saved scheme's colours on
    // <html> before React arrives.
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <div className="backdrop" aria-hidden="true">
          <span className="b1" />
          <span className="b2" />
          <span className="b3" />
          <span className="b4" />
        </div>
        <SiteNav />
        {children}
        <SiteFooter />
        <Vim version={release.version} date={release.date ?? ""} />
      </body>
    </html>
  );
}
