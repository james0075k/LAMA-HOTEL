import { ImageResponse } from "next/og";

/*
 * Social share cards (Open Graph / Twitter), 1200×630. Typographic on brand colours: no photo dependency, fast, and
 * readable as a thumbnail. Satori can't read CSS variables, so the token values are mirrored here.
 */

// token-ok: mirrors --color-tea-shade / --color-first-flush / --color-mist / --color-on-photo in src/styles/tokens.css
const C = { tea: "#1e3a2c", gold: "#c8a15a", mist: "#eef2ef", white: "#ffffff" };

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = "Yolmo Hotel, Ilam, Nepal";

export function ogCard({ kicker, title, detail }: { kicker: string; title: string; detail?: string }): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: C.tea,
        color: C.white,
        fontFamily: "serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: 56, height: 4, background: C.gold }} />
        <div style={{ fontSize: 30, letterSpacing: 1, color: C.mist, fontFamily: "sans-serif" }}>{kicker}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: title.length > 40 ? 64 : 84, lineHeight: 1.08, maxWidth: 1000 }}>{title}</div>
        {detail && (
          <div style={{ fontSize: 34, color: C.mist, fontFamily: "sans-serif", maxWidth: 1000 }}>{detail}</div>
        )}
      </div>
      <div
        style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontFamily: "sans-serif" }}
      >
        <div style={{ fontSize: 40, fontFamily: "serif" }}>Yolmo Hotel</div>
        <div style={{ fontSize: 28, color: C.gold }}>Ilam · Nepal</div>
      </div>
    </div>,
    OG_SIZE,
  );
}
