import { ImageResponse } from "next/og";
import { getPackageState } from "@/lib/chain";
import { config } from "@/lib/config";
import { isPkgPath, pathFromSegments, scanResultOf, statusOf } from "@/lib/core";
import { getScan, scanEntryOf } from "@/lib/scan";

const TONES: Record<string, string> = { good: "#11734b", info: "#3346b8", warn: "#a35a00", bad: "#b42318", muted: "#6c6b74" };

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const pkgPath = pathFromSegments((await params).path);
  const valid = isPkgPath(pkgPath);
  const [state, scan] = valid ? await Promise.all([getPackageState(pkgPath), getScan()]) : [null, null];
  const status = statusOf(state && state.ok ? state.data?.status : "unsealed");
  const entry = valid ? scanEntryOf(scan, pkgPath) : null;
  const result = entry ? scanResultOf(entry.result) : null;
  const pills: Array<{ text: string; color: string }> = [{ text: status.label, color: TONES[status.tone] }];
  if (entry && result) pills.push({ text: entry.result === "pass" ? `${entry.passed ?? 0} tests passing on chain` : result.label, color: TONES[result.tone] });

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#f6f5f1", color: "#17171b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 28, background: "#b3261e", display: "flex", alignItems: "center", justifyContent: "center", }}>
            <svg width="34" height="34" viewBox="0 0 32 32"><path d="M9 16.5l4.6 4.6L23 11" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div style={{ fontSize: 36, fontWeight: 700 }}>SuiteSeal</div>
          <div style={{ fontSize: 26, color: "#6c6b74", marginLeft: 12 }}>verified test seals for Gno.land packages</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ fontSize: pkgPath.length > 34 ? 52 : 68, fontWeight: 700, letterSpacing: -1, fontFamily: "monospace", wordBreak: "break-all" }}>
            {valid ? pkgPath : "Not a package path"}
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            {pills.map((pill) => (
              <div key={pill.text} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: pill.color, color: "#fff", fontSize: 30, fontWeight: 600 }}>
                {pill.text}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#6c6b74" }}>
          <div>{`Re-run from the chain · ${config.network}`}</div>
          <div>{config.chainId}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
