"use client";

import { useEffect, useState } from "react";
import { fmtSize } from "@/lib/fmt";

type Asset = { name: string; size: number };
type Pick = { os: string; file: string; size: number };

// What `uname -sm` would say on the visitor's machine, as far as a browser
// can tell, and the file most people on it want. Static HTML says macOS
// arm64; the browser corrects it.
function detect(): { os: string; arch: string; kind: "mac" | "win" | "deb" | "linux" | "phone" } {
  const ua = navigator.userAgent;
  const plat = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  const arm = /arm|aarch64/i.test(ua + plat);
  if (/Win/i.test(plat) || /Windows/i.test(ua)) return { os: "Windows_NT", arch: arm ? "ARM64" : "x86_64", kind: "win" };
  if (/Android/i.test(ua)) return { os: "Linux", arch: "aarch64", kind: "phone" };
  // an iPad says it is a Mac; a Mac has no touch screen
  if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(plat) && navigator.maxTouchPoints > 1)) return { os: "Darwin", arch: "arm64", kind: "phone" };
  if (/Linux|X11|CrOS/i.test(plat + ua)) return { os: "Linux", arch: arm ? "aarch64" : "x86_64", kind: /Ubuntu|Debian/i.test(ua) ? "deb" : "linux" };
  return { os: "Darwin", arch: "arm64", kind: "mac" };
}

function choose(assets: Asset[], kind: string, arm: boolean): Pick | null {
  const re: Record<string, RegExp> = {
    mac: /macos-arm64\.dmg$/,
    win: arm ? /windows-arm64-setup\.exe$/ : /windows-x64-setup\.exe$/,
    deb: arm ? /_arm64\.deb$/ : /_amd64\.deb$/,
    linux: arm ? /linux-aarch64\.tar\.gz$/ : /linux-x86_64\.tar\.gz$/,
  };
  const a = re[kind] && assets.find((x) => re[kind].test(x.name));
  return a ? { os: kind, file: a.name, size: a.size } : null;
}

// hand doesn't run on a phone: the useful thing to hand over is the page, to
// open on the computer later (the share sheet, or the link on the clipboard)
function Send() {
  const [done, setDone] = useState("");
  const send = async () => {
    const url = "https://handterm.org/";
    try {
      if (navigator.share) { await navigator.share({ title: "hand: a terminal, and only a terminal", url }); return; }
      await navigator.clipboard.writeText(url);
      setDone("link copied");
      setTimeout(() => setDone(""), 1600);
    } catch {}
  };
  return (
    <div className="get">
      <button type="button" className="get-btn" onClick={send}>{done || "↗ send this page to your computer"}</button>
      <span className="faint"><a href="#demo">watch it first</a> · <a href="#download">every download</a></span>
    </div>
  );
}

export function Get({ assets, tag }: { assets: Asset[]; tag: string }) {
  const [u, setU] = useState({ os: "Darwin", arch: "arm64", kind: "mac" as string });
  useEffect(() => setU(detect()), []);
  const pick = choose(assets, u.kind, /arm|aarch64/i.test(u.arch) && u.kind !== "mac");
  const href = pick ? `https://github.com/1ay1/hand/releases/download/${tag}/${pick.file}` : "#download";
  if (u.kind === "phone") return <><div>{u.os} {u.arch} <span className="faint">  # a phone; hand is for macOS, Linux and Windows</span></div><Send /></>;
  return (
    <>
      <div>{u.os} {u.arch} <span className="faint">  # as your browser tells it</span></div>
      <div className="get">
        <a className="get-btn" href={href}>
          <span>⤓ {pick?.file ?? "hand"}</span>
          {pick?.size ? <span className="get-sz">{fmtSize(pick.size)}</span> : null}
        </a>
        <span className="faint">
          other machines: <a href="#download">gh release download</a> · in a terminal: <button type="button" className="clip f2" data-clip="curl handterm.org">curl handterm.org</button>
        </span>
      </div>
    </>
  );
}
