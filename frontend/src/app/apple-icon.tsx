import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// token-ok: mirrors --color-tea-shade and --color-first-flush (Satori can't read CSS variables)
const TEA = "#1e3a2c";
// token-ok: see above
const GOLD = "#c8a15a";

/** Home-screen icon (iOS): the same monogram as icon.svg. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: TEA,
        color: GOLD,
        fontSize: 120,
        fontFamily: "serif",
      }}
    >
      Y
    </div>,
    size,
  );
}
