"use client";

import { useEffect, useState } from "react";

type Asset = { name: string; size: number };
type Pick = { label: string; file: string };

// The visitor's platform -> the file most people on it want. Rendered for
// macOS first (static HTML), then corrected once the browser says what it is.
function choose(assets: Asset[], os: string, arm: boolean): Pick | null {
  const find = (re: RegExp) => assets.find((a) => re.test(a.name))?.name;
  const opts: Record<string, Pick | null> = {
    mac: ((f) => f ? { label: "Download for macOS", file: f } : null)(find(/macos-arm64\.dmg$/)),
    win: ((f) => f ? { label: "Download for Windows", file: f } : null)(find(arm ? /windows-arm64-setup\.exe$/ : /windows-x64-setup\.exe$/)),
    deb: ((f) => f ? { label: "Download for Ubuntu / Debian", file: f } : null)(find(arm ? /_arm64\.deb$/ : /_amd64\.deb$/)),
    linux: ((f) => f ? { label: "Download for Linux", file: f } : null)(find(arm ? /linux-aarch64\.tar\.gz$/ : /linux-x86_64\.tar\.gz$/)),
  };
  return opts[os] ?? null;
}

export function DownloadButton({ assets, tag }: { assets: Asset[]; tag: string }) {
  const [pick, setPick] = useState<Pick | null>(() => choose(assets, "mac", true));
  useEffect(() => {
    const ua = navigator.userAgent;
    const plat = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
    const arm = /arm|aarch64/i.test(ua + plat);
    let os = "mac";
    if (/Win/i.test(plat) || /Windows/i.test(ua)) os = "win";
    else if (/Ubuntu|Debian/i.test(ua)) os = "deb";
    else if (/Linux|X11|CrOS/i.test(plat + ua) && !/Android/i.test(ua)) os = "linux";
    // Apple silicon or Intel can't be told apart from a browser; the dmg for
    // Apple silicon is the default and Intel is one click away below.
    setPick(choose(assets, os, os === "mac" ? true : arm));
  }, [assets]);

  const href = pick ? `https://github.com/1ay1/hand/releases/download/${tag}/${pick.file}` : "#download";
  return (
    <a className="btn btn-primary" href={href}>
      <span>{pick?.label ?? "Download"}</span>
      <small>{pick?.file ?? tag}</small>
    </a>
  );
}
