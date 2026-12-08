import type { Loaded } from "@/lib/chain";
import { bestSealOf, statusOf, type PackageState, type ScanDocument, type ScanEntry, type Tone } from "@/lib/core";

const TIDY_PATH = 46;

export type RegistryView =
  | { kind: "missing" }
  | { kind: "error" }
  | { kind: "none" }
  | { kind: "sealed"; sealId: number; label: string; tone: Tone; confirmations: number };

export interface ReelItem {
  pkgPath: string;
  files: number;
  testFiles: number;
  bytes: number;
  sourceHash: string;
  passed: number;
  seconds: number | null;
  scannedAt: string;
  registry: RegistryView;
}

export function pickSpotlights(scan: ScanDocument | null, count: number): ScanEntry[] {
  if (!scan) return [];
  const passing = scan.packages.filter((entry) => entry.result === "pass" && (entry.passed ?? 0) >= 8 && (entry.test_files ?? 0) > 0 && entry.source_hash);
  const tidy = passing.filter((entry) => entry.pkg_path.length <= TIDY_PATH);
  const pool = (tidy.length >= count ? tidy : passing).slice();
  const picked: ScanEntry[] = [];
  while (pool.length && picked.length < count) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}

export function registryView(state: Loaded<PackageState | null>): RegistryView {
  if (!state.ok) return state.missing ? { kind: "missing" } : { kind: "error" };
  const best = bestSealOf(state.data);
  if (!best) return { kind: "none" };
  const status = statusOf(state.data?.status);
  return { kind: "sealed", sealId: best.id, label: status.label, tone: status.tone, confirmations: best.confirmations?.length ?? 0 };
}

export function reelItem(entry: ScanEntry, state: Loaded<PackageState | null>): ReelItem {
  return {
    pkgPath: entry.pkg_path,
    files: entry.files ?? 0,
    testFiles: entry.test_files ?? 0,
    bytes: entry.bytes ?? 0,
    sourceHash: entry.source_hash ?? "",
    passed: entry.passed ?? 0,
    seconds: entry.seconds ?? null,
    scannedAt: entry.scanned_at,
    registry: registryView(state),
  };
}
