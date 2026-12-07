import { readFile } from "node:fs/promises";
import { cache } from "react";
import { config } from "./config.ts";
import { SCAN_FORMAT, type HistoryRecord, type ScanDocument, type ScanEntry, type ScanResult } from "./core.ts";

export const SCAN_TAG = "scan";

const RELEASE_BASE = `${config.repo}/releases/download/scan-latest`;
const SCAN_URL = process.env.SUITESEAL_SCAN_URL || `${RELEASE_BASE}/latest.json`;
const HISTORY_URL = process.env.SUITESEAL_SCAN_HISTORY_URL || `${RELEASE_BASE}/history.json`;

const MEMO_MS = 600_000;
const memo = new Map<string, { at: number; value: Promise<unknown> }>();

async function download(url: string): Promise<unknown> {
  const response = await fetch(url, { next: { revalidate: 600, tags: [SCAN_TAG] } });
  if (!response.ok) return null;
  return response.json();
}

async function readJSON(url: string, file: string | undefined): Promise<unknown> {
  if (file) return JSON.parse(await readFile(file, "utf8"));
  const hit = memo.get(url);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.value;
  const value = download(url);
  memo.set(url, { at: Date.now(), value });
  value.then(
    (result) => {
      if (result === null) memo.delete(url);
    },
    () => memo.delete(url),
  );
  return value;
}

function isScanDocument(value: unknown): value is ScanDocument {
  const doc = value as ScanDocument;
  return Boolean(doc) && doc.format === SCAN_FORMAT && doc.kind === "scan" && Array.isArray(doc.packages) && Boolean(doc.summary);
}

export const getScan = cache(async (): Promise<ScanDocument | null> => {
  try {
    const value = await readJSON(SCAN_URL, process.env.SUITESEAL_SCAN_FILE);
    return isScanDocument(value) ? value : null;
  } catch {
    return null;
  }
});

export const getHistory = cache(async (): Promise<HistoryRecord[]> => {
  try {
    const value = await readJSON(HISTORY_URL, process.env.SUITESEAL_SCAN_HISTORY_FILE);
    return Array.isArray(value) ? (value as HistoryRecord[]) : [];
  } catch {
    return [];
  }
});

const indexes = new WeakMap<ScanDocument, Map<string, ScanEntry>>();

export function scanEntryOf(scan: ScanDocument | null, pkgPath: string): ScanEntry | null {
  if (!scan) return null;
  let index = indexes.get(scan);
  if (!index) {
    index = new Map(scan.packages.map((entry) => [entry.pkg_path, entry]));
    indexes.set(scan, index);
  }
  return index.get(pkgPath) ?? null;
}

export const RESULT_ORDER: ScanResult[] = ["fail", "error", "timeout", "pass", "no_tests"];

export interface ScanQuery {
  result: ScanResult | "all";
  kind: "all" | "p" | "r";
  q: string;
  page: number;
}

export const PAGE_SIZE = 50;

export function parseScanQuery(params: Record<string, string | string[] | undefined>): ScanQuery {
  const pick = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const result = pick("result");
  const kind = pick("kind");
  const page = Number.parseInt(pick("page"), 10);
  return {
    result: (RESULT_ORDER as string[]).includes(result) ? (result as ScanResult) : "all",
    kind: kind === "p" || kind === "r" ? kind : "all",
    q: pick("q").trim().toLowerCase().slice(0, 120),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function filterScan(scan: ScanDocument, query: ScanQuery) {
  const matches = scan.packages.filter((entry) => {
    if (query.result !== "all" && entry.result !== query.result) return false;
    if (query.kind !== "all" && entry.pkg_path.split("/")[1] !== query.kind) return false;
    if (query.q && !entry.pkg_path.includes(query.q)) return false;
    return true;
  });
  matches.sort((left, right) => {
    const rank = RESULT_ORDER.indexOf(left.result) - RESULT_ORDER.indexOf(right.result);
    return rank !== 0 ? rank : left.pkg_path < right.pkg_path ? -1 : 1;
  });
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(query.page, pages);
  return { total: matches.length, page, pages, entries: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}

export function countByKind(scan: ScanDocument) {
  const counts = { p: 0, r: 0 };
  for (const entry of scan.packages) {
    if (entry.pkg_path.split("/")[1] === "r") counts.r += 1;
    else counts.p += 1;
  }
  return counts;
}
