import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { benchFacts, site, word } from "@/lib/site";

export const dynamic = "force-static";
export const alt = `hand: ${site.tagline} ${site.strap}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const icon = `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), "app", "icon.png")).toString("base64")}`;
  const f = benchFacts();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
          padding: "0 90px", color: "#eaeef2", background: "#06080c",
          backgroundImage:
            "radial-gradient(circle at 12% 8%, rgba(19,126,116,0.85), transparent 46%), radial-gradient(circle at 92% 18%, rgba(28,74,158,0.8), transparent 44%), radial-gradient(circle at 60% 110%, rgba(76,37,128,0.6), transparent 50%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <img src={icon} width={104} height={104} style={{ borderRadius: 24 }} />
          <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -4 }}>hand</div>
        </div>
        <div style={{ marginTop: 44, fontSize: 54, fontWeight: 700, letterSpacing: -2 }}>{site.tagline}</div>
        <div style={{ marginTop: 14, fontSize: 32, color: "#a4aeb9", display: "flex" }}>
          Probably the most beautiful in the world.&nbsp;<span style={{ color: "#74e6d2" }}>Definitely the fastest.</span>
        </div>
        <div style={{ marginTop: 34, fontSize: 24, color: "#67717c" }}>
          {`Fastest at ${f.wins} of vtebench's ${f.total} workloads against ${word(f.others)} other terminals · hand.xibe.ai`}
        </div>
      </div>
    ),
    size,
  );
}
