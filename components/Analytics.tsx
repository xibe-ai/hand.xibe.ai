"use client";

// Umami (self-hosted at analytics.xibe.ai, no cookies), as the other xibe
// sites have it. Absent when blocked: every call is a no-op.

import { useEffect } from "react";

export const UMAMI_SRC = "https://analytics.xibe.ai/script.js";
export const UMAMI_ID = "6bccdd9e-16cd-445e-a1fe-783b6114856a";

type Umami = { track: (name: string, data?: Record<string, string | number>) => void };

export function track(name: string, data?: Record<string, string | number>) {
  try {
    (window as unknown as { umami?: Umami }).umami?.track(name, data);
  } catch {}
}

/** Where people go next: downloads, releases, GitHub, elsewhere. */
export function Analytics() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.host === location.host) return;
      const u = new URL(a.href, location.href);
      const kind = u.pathname.includes("/releases/download/") ? "download"
                 : u.pathname.includes("/releases") ? "releases-click"
                 : u.host === "github.com" ? "github-click" : "outbound-click";
      const data: Record<string, string> = { to: u.host + u.pathname, page: location.pathname };
      if (kind === "download") data.file = u.pathname.split("/").pop() ?? "";
      track(kind, data);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
