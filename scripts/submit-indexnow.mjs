#!/usr/bin/env node
// Ping IndexNow (Bing, DuckDuckGo, Yandex, Ecosia...) with every URL in the
// sitemap after a deploy. Never fails the deploy: any error just warns.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "handterm.org";
const KEY = "2f1fe4d0e4838cfd979acaef1df93756"; // served at /<key>.txt from public/
const bail = (m) => { console.warn(`[submit-indexnow] ${m}`); process.exit(0); };

const sitemap = join(ROOT, "out", "sitemap.xml");
if (!existsSync(sitemap)) bail("no out/sitemap.xml");
const urlList = [...readFileSync(sitemap, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urlList.length) bail("sitemap had no <loc> entries");

try {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
  });
  console.log(`[submit-indexnow] submitted ${urlList.length} URLs -> HTTP ${res.status}`);
} catch (err) {
  bail(`request failed (${err.message})`);
}
