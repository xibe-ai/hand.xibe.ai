import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { benchFacts, schemes, site, type Scheme } from "@/lib/site";
import { DEFAULT_SCHEME, mix } from "@/lib/theme";

// The share card is the site in miniature: a hand window on the desktop, in
// hand's default scheme, the README's three lines and the race's front.

export const dynamic = "force-static";
export const alt = `hand: ${site.tagline} ${site.strap}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const wordmark = `data:image/svg+xml;base64,${fs.readFileSync(path.join(process.cwd(), "public", "wordmark.svg")).toString("base64")}`;
const font = (f: string) => fs.readFileSync(path.join(process.cwd(), "assets", "fonts", f));

export default function OpengraphImage() {
  const s = (schemes.featured.find((x) => x[0] === DEFAULT_SCHEME) ?? schemes.featured[0]) as Scheme;
  const [, , paper, inkHex, , , accent] = s;
  const ink = `#${inkHex}`;
  const c = (s.slice(7) as string[]).map((x) => `#${x}`);
  const dim = `#${mix(inkHex, paper, 0.38)}`, faint = `#${mix(inkHex, paper, 0.6)}`, rule = `#${mix(paper, inkHex, 0.14)}`;
  const f = benchFacts();
  const front = f.order.slice(0, 4);
  const best = front[0].g;

  const prompt = (cmd: string) => (
    <div style={{ display: "flex", alignItems: "center", fontSize: 22 }}>
      <div style={{ width: 4, height: 22, borderRadius: 2, background: c[2], marginLeft: -20, marginRight: 16 }} />
      <span style={{ color: c[4], fontWeight: 700 }}>~/hand</span>
      <span style={{ color: c[5], marginLeft: 13 }}>main</span>
      <span style={{ color: c[2], fontWeight: 700, marginLeft: 13 }}>❯</span>
      <span style={{ color: ink, marginLeft: 13 }}>{cmd}</span>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", padding: "46px 56px", fontFamily: "JetBrains Mono",
          background: `#${mix(paper, "05060a", 0.55)}`,
          backgroundImage: `radial-gradient(circle at 6% 0%, ${c[4]}88, transparent 42%), radial-gradient(circle at 100% 30%, ${c[5]}77, transparent 40%), radial-gradient(circle at 80% 110%, #${accent}66, transparent 45%)`,
        }}
      >
        <div
          style={{
            display: "flex", flexDirection: "column", width: "100%", borderRadius: 18, overflow: "hidden",
            background: `#${paper}`, border: `1px solid rgba(255,255,255,0.14)`, boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
          }}
        >
          <div style={{ display: "flex", height: 50, borderBottom: `1px solid ${rule}`, fontSize: 18, color: faint }}>
            <div style={{ display: "flex", alignItems: "center", padding: "0 26px", color: ink, borderBottom: `3px solid #${accent}`, borderRight: `1px solid ${rule}` }}>
              <span style={{ color: `#${accent}`, fontWeight: 700, marginRight: 12 }}>1</span>~/hand
            </div>
            <div style={{ display: "flex", alignItems: "center", padding: "0 26px", borderRight: `1px solid ${rule}` }}>2 vtebench</div>
            <div style={{ display: "flex", alignItems: "center", padding: "0 26px", borderRight: `1px solid ${rule}` }}>3 changelog</div>
            <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end", paddingRight: 8 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wordmark} alt="" height={22} width={74} />
            </div>
            <div style={{ display: "flex", alignItems: "center", padding: "0 26px", letterSpacing: 18 }}>–□×</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", padding: "30px 48px 0 56px" }}>
            {prompt("cat README.md | head -3")}
            <div style={{ display: "flex", marginTop: 16, fontSize: 51, fontWeight: 800, letterSpacing: -2, color: ink, lineHeight: 1.05 }}>
              A terminal, and only a terminal.
            </div>
            <div style={{ display: "flex", marginTop: 16, fontSize: 25, color: dim }}>
              Probably the most beautiful in the world.&nbsp;<span style={{ color: `#${accent}`, fontWeight: 700 }}>Definitely the fastest.</span>
            </div>

            <div style={{ display: "flex", marginTop: 40 }}>{prompt("vtebench --against ten others")}</div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 14, gap: 9 }}>
              {front.map((o) => {
                const me = o.name === "hand";
                const cells = Math.max(1, Math.round((best / o.g) * 62));
                return (
                  <div key={o.name} style={{ display: "flex", alignItems: "center", fontSize: 19 }}>
                    <span style={{ width: 130, color: me ? `#${accent}` : dim, fontWeight: me ? 700 : 400 }}>{o.name}</span>
                    <div style={{ display: "flex", width: 744, height: 16 }}>
                      {Array.from({ length: cells }, (_, i) => (
                        <div key={i} style={{ width: 9, height: 16, marginRight: 3, background: me ? `#${accent}` : faint }} />
                      ))}
                    </div>
                    <span style={{ marginLeft: 22, color: me ? `#${accent}` : faint, fontWeight: me ? 700 : 400 }}>{o.g.toFixed(2)}×</span>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 17, color: faint }}>
              {`# fastest at ${f.wins} of vtebench's ${f.total} workloads · hand.xibe.ai`}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "JetBrains Mono", data: font("JetBrainsMono-Regular.ttf"), weight: 400, style: "normal" },
        { name: "JetBrains Mono", data: font("JetBrainsMono-Bold.ttf"), weight: 700, style: "normal" },
        { name: "JetBrains Mono", data: font("JetBrainsMono-ExtraBold.ttf"), weight: 800, style: "normal" },
      ],
    },
  );
}
