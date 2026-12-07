import { ImageResponse } from "next/og";

export const alt = "SuiteSeal: verified test seals for Gno.land packages";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 88, background: "#f6f5f1", color: "#17171b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ width: 72, height: 72, borderRadius: 36, background: "#b3261e", display: "flex", alignItems: "center", justifyContent: "center", }}>
            <svg width="44" height="44" viewBox="0 0 32 32"><path d="M9 16.5l4.6 4.6L23 11" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div style={{ fontSize: 48, fontWeight: 700 }}>SuiteSeal</div>
        </div>
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, marginTop: 44, lineHeight: 1.05 }}>Know the code you import</div>
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, color: "#b3261e", lineHeight: 1.05 }}>actually passes its tests.</div>
        <div style={{ fontSize: 30, color: "#6c6b74", marginTop: 40 }}>Re-run from the chain · sealed on Gno.land · confirmed by anyone</div>
      </div>
    ),
    size,
  );
}
