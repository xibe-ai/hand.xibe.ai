import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./site.css";
import { Analytics, UMAMI_ID, UMAMI_SRC } from "@/components/Analytics";
import { Tabs, TopBar } from "@/components/Chrome";
import { DocsCopy, DocsFind } from "@/components/DocsFind";
import { Fx } from "@/components/Fx";
import { Hints } from "@/components/Hints";
import { Look } from "@/components/Look";
import { Scrollbar } from "@/components/Scrollbar";
import { Shell } from "@/components/Shell";
import { TypeOnView } from "@/components/TypeOnView";
import { WinState } from "@/components/Window";
import { pages } from "@/lib/docs";
import { release, schemes, site, type Scheme } from "@/lib/site";
import { BOOT, cssVars, DEFAULT_LOOK, DEFAULT_SCHEME, lookVars, schemeVars } from "@/lib/theme";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
  variable: "--font-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1b0c18",
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "hand: the fastest GPU terminal emulator for macOS, Linux and Windows",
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
    title: "hand: the fastest GPU terminal emulator for macOS, Linux and Windows",
    description: site.description,
    siteName: "hand",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "hand: the fastest GPU terminal emulator for macOS, Linux and Windows",
    description: site.description,
  },
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
};

// Structured data: what the page is (a website) and what it describes (an app).
const LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      url: site.url + "/",
      name: "hand",
      description: site.description,
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${site.url}/#app`,
      name: "hand",
      alternateName: "handterm",
      url: site.url + "/",
      description: site.description,
      applicationCategory: "DeveloperApplication",
      applicationSubCategory: "Terminal emulator",
      operatingSystem: "macOS, Linux, Windows",
      softwareVersion: release.version,
      datePublished: release.date || undefined,
      license: "https://opensource.org/licenses/MIT",
      isAccessibleForFree: true,
      codeRepository: site.github,
      downloadUrl: site.github + "/releases/latest",
      image: site.url + "/opengraph-image",
      author: { "@type": "Person", name: "Ayush Bhat", url: "https://github.com/1ay1" },
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
});

const def = (schemes.featured.find((s) => s[0] === DEFAULT_SCHEME) ?? schemes.featured[0]) as Scheme;
// hand's default scheme and look, painted by CSS before any script runs
const DEFAULTS = `:root{${cssVars({ ...schemeVars(def), ...lookVars(DEFAULT_LOOK) })}}`;
const NOSCRIPT = `.blk .c,.blk .out{opacity:1!important;animation:none!important}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: BOOT puts a saved scheme's colours on <html>
    // before React arrives.
    <html lang="en" className={`${mono.variable} win-max`} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: DEFAULTS }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <noscript><style dangerouslySetInnerHTML={{ __html: NOSCRIPT }} /></noscript>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: LD }} />
        <script defer src={UMAMI_SRC} data-website-id={UMAMI_ID} />
      </head>
      <body>
        <a className="skip" href="#screen">skip to the page</a>
        <div className="desk" aria-hidden="true">
          <span className="w1" />
          <span className="w2" />
          <span className="w3" />
          <span className="w4" />
        </div>
        <TopBar def={def} tag={release.tag} />
        <div className="win">
          <Tabs />
          <main className="screen" id="screen">
            {children}
            <Shell def={def} version={release.version} date={release.date ?? ""} docs={pages.map((p) => [p.slug, p.title])} count={schemes.count} />
          </main>
          <Scrollbar />
        </div>
        <p className="desk-note">
          hand {release.version} · MIT · <a href={site.github}>github.com/1ay1/hand</a> · this page is a hand window
          drawn in HTML; in a real terminal, <button type="button" className="clip f2" data-clip="curl handterm.org">curl handterm.org</button>
        </p>
        <WinState />
        <Hints />
        <DocsFind />
        <DocsCopy />
        <Look />
        <Fx />
        <TypeOnView />
        <Analytics />
      </body>
    </html>
  );
}
