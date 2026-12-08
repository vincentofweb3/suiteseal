export const SOURCE_FORMAT = "suiteseal-src/1";
export const SCAN_FORMAT = "suiteseal-scan/1";

const PKGPATH_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+\/[pr](\/[a-z0-9_-]+)+$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;

export type Tone = "good" | "info" | "warn" | "bad" | "muted";
export type SealStatus = "confirmed" | "sealed" | "disputed" | "withdrawn" | "unsealed";
export type ScanResult = "pass" | "fail" | "no_tests" | "error" | "timeout";

export interface NetworkConfig {
  network: string;
  chainId: string;
  rpc: string;
  gnoweb: string;
  registry: string;
  gasWanted: string;
  gasFee: string;
}

export interface Vote {
  voter: string;
  toolchain?: string;
  test_count?: number;
  note: string;
  height: number;
  time: number;
}

export interface Seal {
  id: number;
  pkg_path: string;
  status: SealStatus;
  source_hash: string;
  toolchain: string;
  test_count: number;
  file_count: number;
  note: string;
  sealer: string;
  height: number;
  time: number;
  withdrawn: boolean;
  confirmations: Vote[];
  disputes: Vote[];
}

export interface RequestEntry {
  pkg_path: string;
  note: string;
  count: number;
  height: number;
  time: number;
  requesters?: string[];
}

export interface PackageState {
  pkg_path: string;
  status: SealStatus;
  best_seal: number | null;
  seals: Seal[];
  request: RequestEntry | null;
}

export interface VerifierEntry {
  address: string;
  seals: number;
  confirmations: number;
  disputes: number;
  requests: number;
}

export interface RegistrySummary {
  realm?: string;
  seals: number;
  packages: number;
  confirmations: number;
  disputes: number;
  open_requests: number;
  closed_requests: number;
  verifiers: number;
  homepage?: string;
  latest: Seal[];
  top_verifiers: VerifierEntry[];
}

export interface ScanEntry {
  pkg_path: string;
  result: ScanResult;
  scanned_at: string;
  source_hash?: string;
  files?: number;
  test_files?: number;
  bytes?: number;
  passed?: number;
  failed?: string[];
  seconds?: number;
  stage?: string;
  detail?: string;
}

export interface ScanSummary {
  total: number;
  pass: number;
  fail: number;
  no_tests: number;
  error: number;
  timeout: number;
  pending: number;
  tests_passed: number;
}

export interface ScanDocument {
  format: string;
  kind: string;
  chain_id: string;
  remote: string;
  toolchain: string;
  prefixes: string[];
  started_at: string;
  finished_at: string;
  shards: number;
  summary: ScanSummary;
  packages: ScanEntry[];
}

export interface HistoryRecord {
  finished_at: string;
  chain_id: string;
  toolchain: string;
  summary: ScanSummary;
}

export type ArgumentPairs = Array<[string, string]>;

export const STATUS: Record<SealStatus, { label: string; tone: Tone; blurb: string }> = {
  confirmed: { label: "Confirmed", tone: "good", blurb: "Independently reproduced" },
  sealed: { label: "Sealed", tone: "info", blurb: "Waiting for a second verifier" },
  disputed: { label: "Disputed", tone: "warn", blurb: "Someone could not reproduce it" },
  withdrawn: { label: "Withdrawn", tone: "muted", blurb: "Taken back by its sealer" },
  unsealed: { label: "Unsealed", tone: "muted", blurb: "Nobody has verified it yet" },
};

export const SCAN_RESULTS: Record<ScanResult, { label: string; tone: Tone; blurb: string }> = {
  pass: { label: "Passing", tone: "good", blurb: "Every test passed when re-run from the chain" },
  fail: { label: "Failing", tone: "bad", blurb: "A test failed or the package did not build" },
  no_tests: { label: "No tests", tone: "muted", blurb: "No test files were deployed with it" },
  error: { label: "Unresolved", tone: "warn", blurb: "The files or the dependencies could not be fetched" },
  timeout: { label: "Timed out", tone: "warn", blurb: "The tests did not finish in time" },
};

export function statusOf(value: string | null | undefined) {
  return STATUS[(value as SealStatus) in STATUS ? (value as SealStatus) : "unsealed"];
}

export function scanResultOf(value: string | null | undefined) {
  return SCAN_RESULTS[(value as ScanResult) in SCAN_RESULTS ? (value as ScanResult) : "error"];
}

export function isPkgPath(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && PKGPATH_PATTERN.test(value);
}

export function isSourceHash(value: unknown): value is string {
  return typeof value === "string" && HASH_PATTERN.test(value);
}

export function isTestFile(name: string): boolean {
  return name.endsWith("_test.gno") || name.endsWith("_filetest.gno");
}

export function isRealmPath(pkgPath: string): boolean {
  return pkgPath.split("/")[1] === "r";
}

export function compareNames(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function toHex(buffer: ArrayBuffer | Uint8Array): string {
  return Array.from(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return toHex(await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

export async function sourceListing(files: Map<string, Uint8Array>): Promise<string> {
  const names = Array.from(files.keys()).sort(compareNames);
  const lines: string[] = [];
  for (const name of names) {
    lines.push(`${await sha256Hex(files.get(name) as Uint8Array)}  ${name}\n`);
  }
  return lines.join("");
}

export async function sourceHash(files: Map<string, Uint8Array>): Promise<string> {
  return sha256Hex(new TextEncoder().encode(await sourceListing(files)));
}

export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function summarizeAbciLog(log: unknown): string {
  const lines = String(log || "").split("\n");
  for (const line of lines) {
    const match = line.match(/^\s*0\s+\S+\s+-\s+(.+)$/);
    if (match) return match[1].trim();
  }
  const first = lines.find((line) => line.trim() && !line.startsWith("--="));
  return first ? first.trim().replace(/^Data:\s*/, "") : "query failed";
}

export class QueryError extends Error {
  readonly transient: boolean;

  constructor(message: string, transient = false) {
    super(message);
    this.name = "QueryError";
    this.transient = transient;
  }
}

export function isNotFound(error: unknown): boolean {
  return /package not found|is not available|has no files/i.test(String((error as Error)?.message ?? error));
}

interface AbciEnvelope {
  error?: unknown;
  result?: { response?: { ResponseBase?: { Error?: unknown; Log?: string; Data?: string | null } } };
}

export function decodeAbciEnvelope(envelope: AbciEnvelope): Uint8Array {
  if (envelope.error) throw new QueryError(`rpc error: ${JSON.stringify(envelope.error)}`);
  const base = envelope?.result?.response?.ResponseBase || {};
  if (base.Error) throw new QueryError(summarizeAbciLog(base.Log));
  return base.Data ? decodeBase64(base.Data) : new Uint8Array();
}

export function abciQueryURL(rpc: string, path: string, data: string): string {
  const base = rpc.replace(/\/+$/, "");
  const hex = toHex(new TextEncoder().encode(data));
  return `${base}/abci_query?path=${encodeURIComponent(JSON.stringify(path))}&data=0x${hex}`;
}

export type FetchInit = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } };

export async function abciQuery(rpc: string, path: string, data: string, init: FetchInit = {}): Promise<Uint8Array> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(abciQueryURL(rpc, path, data), init);
      if (!response.ok) throw new QueryError(`rpc answered HTTP ${response.status}`, true);
      return decodeAbciEnvelope((await response.json()) as AbciEnvelope);
    } catch (error) {
      if (error instanceof QueryError && !error.transient) throw error;
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw new QueryError(`cannot reach ${rpc}: ${(lastError as Error)?.message ?? lastError}`, true);
}

const NUL = String.fromCharCode(0);

export function isSafeFilename(name: string): boolean {
  return Boolean(name) && name !== "." && name !== ".." && !name.includes("/") && !name.includes("\\") && !name.includes(NUL);
}

export async function listFiles(rpc: string, pkgPath: string, init: FetchInit = {}): Promise<string[]> {
  const listing = new TextDecoder().decode(await abciQuery(rpc, "vm/qfile", pkgPath, init));
  const names = listing.split("\n").map((line) => line.trim()).filter(Boolean);
  if (names.length === 0) throw new QueryError(`${pkgPath} has no files on this network`);
  for (const name of names) {
    if (!isSafeFilename(name)) throw new QueryError(`unsafe file name from the chain: ${name}`);
  }
  return names;
}

export interface FetchPackageOptions {
  init?: FetchInit;
  concurrency?: number;
  onProgress?: (done: number, total: number) => void;
}

export async function fetchPackage(rpc: string, pkgPath: string, options: FetchPackageOptions = {}): Promise<Map<string, Uint8Array>> {
  const { init = {}, concurrency = 6, onProgress = () => {} } = options;
  const names = await listFiles(rpc, pkgPath, init);
  const files = new Map<string, Uint8Array>();
  let next = 0;
  let done = 0;
  onProgress(done, names.length);
  const worker = async () => {
    while (next < names.length) {
      const name = names[next];
      next += 1;
      files.set(name, await abciQuery(rpc, "vm/qfile", `${pkgPath}/${name}`, init));
      done += 1;
      onProgress(done, names.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, names.length) }, worker));
  return files;
}

export async function renderJSON<T>(rpc: string, registry: string, route: string, init: FetchInit = {}): Promise<T | null> {
  const raw = new TextDecoder().decode(await abciQuery(rpc, "vm/qrender", `${registry}:${route}`, init)).trim();
  if (raw === "" || raw === "null") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new QueryError(`the registry returned something that is not JSON: ${raw.slice(0, 120)}`);
  }
}

export interface FileSummary {
  name: string;
  bytes: number;
  sha256: string;
  test: boolean;
}

export async function summarizeFiles(files: Map<string, Uint8Array>): Promise<FileSummary[]> {
  const names = Array.from(files.keys()).sort(compareNames);
  const summaries: FileSummary[] = [];
  for (const name of names) {
    const body = files.get(name) as Uint8Array;
    summaries.push({ name, bytes: body.length, sha256: await sha256Hex(body), test: isTestFile(name) });
  }
  return summaries;
}

export function webBaseFor(rpc: string): string | null {
  try {
    const host = new URL(rpc).hostname;
    return host.startsWith("rpc.") ? `https://${host.slice(4)}` : null;
  } catch {
    return null;
  }
}

export function webPath(pkgPath: string): string {
  const slash = pkgPath.indexOf("/");
  return slash >= 0 ? pkgPath.slice(slash) : `/${pkgPath}`;
}

export function gnowebLink(config: Pick<NetworkConfig, "gnoweb" | "rpc">, pkgPath: string, argument = ""): string | null {
  const base = config.gnoweb || webBaseFor(config.rpc);
  if (!base) return null;
  return `${base}${webPath(pkgPath)}${argument ? `:${argument}` : ""}`;
}

export function sourceLink(config: Pick<NetworkConfig, "gnoweb" | "rpc">, pkgPath: string): string | null {
  const link = gnowebLink(config, pkgPath);
  return link && isRealmPath(pkgPath) ? `${link}$source` : link;
}

export function txLink(config: Pick<NetworkConfig, "gnoweb" | "rpc" | "registry">, func: string, pairs: ArgumentPairs): string | null {
  const base = config.gnoweb || webBaseFor(config.rpc);
  if (!base) return null;
  const query = pairs.map(([name, value]) => `&${name}=${encodeURIComponent(value)}`).join("");
  return `${base}${webPath(config.registry)}$help&func=${func}${query}`;
}

function shellQuote(value: string): string {
  if (value === "") return "''";
  return /^[A-Za-z0-9_\-./:=@%+,]+$/.test(value) ? value : `'${value.replace(/'/g, `'"'"'`)}'`;
}

export function gnokeyCommand(config: Pick<NetworkConfig, "registry" | "gasWanted" | "gasFee" | "chainId" | "rpc">, func: string, pairs: ArgumentPairs): string {
  const parts = ["gnokey", "maketx", "call", "-pkgpath", config.registry, "-func", func];
  for (const [, value] of pairs) parts.push("-args", value);
  parts.push("-gas-wanted", config.gasWanted, "-gas-fee", config.gasFee, "-broadcast", "-chainid", config.chainId, "-remote", config.rpc);
  return `${parts.map(shellQuote).join(" ")} "$GNO_KEY_NAME"`;
}

export function checkCommand(pkgPath: string, sealId?: number | null): string {
  return `python3 tool/suiteseal.py check --pkgpath ${pkgPath}${sealId ? ` --seal ${sealId}` : ""}`;
}

export function normalizeInput(text: string): string {
  let value = String(text || "").trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      value = url.pathname.split(/[:$]/)[0];
      if (!value.startsWith("/gno.land/") && !value.startsWith("/pkg/")) value = `gno.land${value}`;
    } catch {
      return value;
    }
  }
  value = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (value.startsWith("pkg/")) value = value.slice(4);
  if (/^[pr]\//.test(value)) value = `gno.land/${value}`;
  return value;
}

export function packageRoute(pkgPath: string): string {
  return `/pkg/${pkgPath}`;
}

export function pathFromSegments(segments: string[] | undefined): string {
  return (segments || []).map((segment) => decodeURIComponent(segment)).join("/").replace(/\.svg$/, "");
}

export function bestSealOf(state: Pick<PackageState, "best_seal" | "seals"> | null | undefined): Seal | null {
  if (!state || !Array.isArray(state.seals)) return null;
  return state.seals.find((seal) => seal.id === state.best_seal) || null;
}

export function matchSeals(state: Pick<PackageState, "seals"> | null | undefined, digest: string | null) {
  const seals = state && Array.isArray(state.seals) ? state.seals : [];
  return seals.map((seal) => ({ seal, matches: digest ? seal.source_hash === digest : null }));
}

export function shortAddress(address: string): string {
  const text = String(address || "");
  return text.length <= 14 ? text : `${text.slice(0, 8)}…${text.slice(-4)}`;
}

export function shortHash(hash: string): string {
  const text = String(hash || "");
  return text.length <= 16 ? text : `${text.slice(0, 10)}…${text.slice(-6)}`;
}

export function formatBytes(count: number): string {
  if (count < 1024) return `${count} B`;
  if (count < 1024 * 1024) return `${(count / 1024).toFixed(1)} KB`;
  return `${(count / 1024 / 1024).toFixed(2)} MB`;
}

export function formatTime(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return "–";
  return new Date(unixSeconds * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function formatIso(iso: string | null | undefined): string {
  if (!iso) return "–";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "–" : date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function plural(count: number, noun: string, many = `${noun}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? noun : many}`;
}

export function percent(part: number, whole: number): string {
  if (!whole) return "–";
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

export function emptySummary(): ScanSummary {
  return { total: 0, pass: 0, fail: 0, no_tests: 0, error: 0, timeout: 0, pending: 0, tests_passed: 0 };
}

export function relativeTime(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "–";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "–";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return "just now";
  const units: Array<[number, string]> = [
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    if (seconds >= size) {
      const count = Math.floor(seconds / size);
      return `${count} ${name}${count === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

export function isAddress(value: unknown): value is string {
  return typeof value === "string" && /^g1[02-9ac-hj-np-z]{38}$/.test(value);
}

export function parseUgnot(coins: string | null | undefined): number {
  let total = 0;
  for (const part of String(coins || "").split(",")) {
    const match = /^\s*(\d+)ugnot\s*$/.exec(part);
    if (match) total += Number.parseInt(match[1], 10);
  }
  return total;
}

export function formatGnot(ugnot: number): string {
  const gnot = ugnot / 1_000_000;
  return `${gnot.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} GNOT`;
}

export function addressHue(address: string): number {
  let hash = 0;
  for (const char of String(address || "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}

export const RESULT_ORDER: ScanResult[] = ["fail", "error", "timeout", "pass", "no_tests"];
export const PAGE_SIZE = 50;

export type ScanSort = "result" | "passed" | "time" | "path";
const SORTS: ScanSort[] = ["result", "passed", "time", "path"];

export interface ScanQuery {
  result: ScanResult | "all";
  kind: "all" | "p" | "r";
  q: string;
  sort: ScanSort;
  page: number;
}

export function parseScanQuery(params: Record<string, string | string[] | undefined>): ScanQuery {
  const pick = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
  const result = pick("result");
  const kind = pick("kind");
  const sort = pick("sort");
  const page = Number.parseInt(pick("page"), 10);
  return {
    result: (RESULT_ORDER as string[]).includes(result) ? (result as ScanResult) : "all",
    kind: kind === "p" || kind === "r" ? kind : "all",
    q: pick("q").trim().toLowerCase().slice(0, 120),
    sort: (SORTS as string[]).includes(sort) ? (sort as ScanSort) : "result",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function healthHref(query: ScanQuery, change: Partial<ScanQuery>): string {
  const next = { ...query, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.result !== "all") params.set("result", next.result);
  if (next.kind !== "all") params.set("kind", next.kind);
  if (next.q.trim()) params.set("q", next.q.trim().toLowerCase());
  if (next.sort !== "result") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `/health?${text}` : "/health";
}

function byPath(left: ScanEntry, right: ScanEntry): number {
  return left.pkg_path < right.pkg_path ? -1 : left.pkg_path > right.pkg_path ? 1 : 0;
}

export function filterScan(scan: Pick<ScanDocument, "packages">, query: ScanQuery) {
  const matches = scan.packages.filter((entry) => {
    if (query.result !== "all" && entry.result !== query.result) return false;
    if (query.kind !== "all" && entry.pkg_path.split("/")[1] !== query.kind) return false;
    if (query.q && !entry.pkg_path.includes(query.q)) return false;
    return true;
  });
  matches.sort((left, right) => {
    if (query.sort === "passed") return (right.passed ?? 0) - (left.passed ?? 0) || byPath(left, right);
    if (query.sort === "time") return (right.seconds ?? 0) - (left.seconds ?? 0) || byPath(left, right);
    if (query.sort === "path") return byPath(left, right);
    return RESULT_ORDER.indexOf(left.result) - RESULT_ORDER.indexOf(right.result) || byPath(left, right);
  });
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(query.page, pages);
  return { total: matches.length, page, pages, entries: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}

export function pageWindow(page: number, pages: number): Array<number | null> {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((value) => value >= 1 && value <= pages));
  const sorted = [...wanted].sort((left, right) => left - right);
  const out: Array<number | null> = [];
  for (const value of sorted) {
    const previous = out[out.length - 1];
    if (typeof previous === "number" && value - previous > 1) out.push(null);
    out.push(value);
  }
  return out;
}

export function isoFromUnix(seconds: number | null | undefined): string | null {
  if (!seconds || !Number.isFinite(seconds)) return null;
  return new Date(seconds * 1000).toISOString();
}

export interface WalletResponse {
  status?: string;
  type?: string;
  message?: string;
}

export function walletAccepted(response: WalletResponse | null | undefined): boolean {
  return response?.status === "success" || response?.type === "ALREADY_CONNECTED";
}

export function walletProblem(response: WalletResponse | null | undefined): string {
  switch (response?.type) {
    case "NO_ACCOUNT":
      return "Adena has no account yet. Open Adena, finish creating or importing a wallet, then try again.";
    case "CONNECTION_REJECTED":
      return "The connection was rejected in Adena. Try again and press Connect in the Adena window.";
    case "UNRESOLVED_TRANSACTION_EXISTS":
      return "Another Adena window is still open. Finish or close it, then try again.";
    case "NOT_CONNECTED":
      return "SuiteSeal is not connected to Adena yet. Connect the wallet first.";
    case "TRANSACTION_REJECTED":
      return "The transaction was rejected in Adena.";
    case "UNADDED_NETWORK":
      return "This network is not added in Adena.";
    default:
      return response?.message || "Adena did not complete the request.";
  }
}
