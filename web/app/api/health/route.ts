import { jsonResponse, preflight } from "@/lib/api";
import { getScan } from "@/lib/scan";

export async function GET(request: Request) {
  const scan = await getScan();
  if (!scan) return jsonResponse({ error: "no scan has been published yet" }, { status: 404 });
  const url = new URL(request.url);
  const result = url.searchParams.get("result");
  const includePackages = url.searchParams.get("packages") === "1" || Boolean(result);
  const { packages, ...meta } = scan;
  return jsonResponse(
    includePackages ? { ...meta, packages: result ? packages.filter((entry) => entry.result === result) : packages } : meta,
    { maxAge: 300 },
  );
}

export const OPTIONS = preflight;
