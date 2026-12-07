import { jsonResponse, preflight } from "@/lib/api";
import { getPackageState, getSource } from "@/lib/chain";
import { config } from "@/lib/config";
import { isPkgPath, pathFromSegments, SOURCE_FORMAT } from "@/lib/core";
import { getScan, scanEntryOf } from "@/lib/scan";

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const pkgPath = pathFromSegments((await params).path);
  if (!isPkgPath(pkgPath)) return jsonResponse({ error: "not a package path" }, { status: 400 });
  const [source, state, scan] = await Promise.all([getSource(pkgPath), getPackageState(pkgPath), getScan()]);
  if (!source.ok && source.missing) return jsonResponse({ pkg_path: pkgPath, error: `not deployed on ${config.chainId}` }, { status: 404 });
  return jsonResponse({
    pkg_path: pkgPath,
    network: { chain_id: config.chainId, rpc: config.rpc },
    source: source.ok
      ? { format: SOURCE_FORMAT, hash: source.data.hash, bytes: source.data.bytes, test_files: source.data.testFiles, files: source.data.files }
      : null,
    source_error: source.ok ? null : source.error,
    registry: {
      realm: config.registry,
      deployed: state.ok ? true : state.missing ? false : null,
      state: state.ok ? state.data : null,
      error: state.ok || state.missing ? null : state.error,
    },
    scan: scan ? { toolchain: scan.toolchain, finished_at: scan.finished_at, entry: scanEntryOf(scan, pkgPath) } : null,
  });
}

export const OPTIONS = preflight;
