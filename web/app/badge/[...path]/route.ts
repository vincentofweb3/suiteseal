import { getPackageState } from "@/lib/chain";
import { bestSealOf, isPkgPath, pathFromSegments } from "@/lib/core";
import { renderBadge, scanBadge, sealBadge, type BadgeSpec } from "@/lib/badge";
import { getScan, scanEntryOf } from "@/lib/scan";

function svg(spec: BadgeSpec, maxAge: number): Response {
  return new Response(renderBadge(spec), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=3600`,
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const pkgPath = pathFromSegments((await params).path);
  const type = new URL(request.url).searchParams.get("type");
  if (!isPkgPath(pkgPath)) return svg({ label: "suiteseal", message: "invalid path", tone: "muted" }, 3600);
  if (type === "scan") {
    const scan = await getScan();
    return svg(scanBadge(scanEntryOf(scan, pkgPath)), 600);
  }
  const state = await getPackageState(pkgPath);
  if (!state.ok) return svg(sealBadge(state.missing ? "unsealed" : "unknown"), state.missing ? 300 : 60);
  const best = bestSealOf(state.data);
  return svg(sealBadge(state.data?.status ?? "unsealed", best?.confirmations?.length ?? 0), 300);
}
