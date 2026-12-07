export const SOURCE_FORMAT = "suiteseal-src/1";

const PKGPATH_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+\/[pr](\/[a-z0-9_-]+)+$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;

export const STATUS = {
  confirmed: { label: "Confirmed", tone: "good", blurb: "Independently reproduced" },
  sealed: { label: "Sealed", tone: "info", blurb: "Waiting for a second verifier" },
  disputed: { label: "Disputed", tone: "warn", blurb: "Someone could not reproduce it" },
  withdrawn: { label: "Withdrawn", tone: "muted", blurb: "Taken back by its sealer" },
  unsealed: { label: "Unsealed", tone: "muted", blurb: "Nobody has verified it yet" },
};

export function statusOf(value) {
  return STATUS[value] || STATUS.unsealed;
}

export function isPkgPath(value) {
  return typeof value === "string" && value.length <= 200 && PKGPATH_PATTERN.test(value);
}

export function isSourceHash(value) {
  return typeof value === "string" && HASH_PATTERN.test(value);
}

export function isTestFile(name) {
  return name.endsWith("_test.gno") || name.endsWith("_filetest.gno");
}

export function compareNames(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(bytes) {
  return toHex(await globalThis.crypto.subtle.digest("SHA-256", bytes));
}

export async function sourceListing(files) {
  const names = Array.from(files.keys()).sort(compareNames);
  const lines = [];
  for (const name of names) {
    lines.push(`${await sha256Hex(files.get(name))}  ${name}\n`);
  }
  return lines.join("");
}

export async function sourceHash(files) {
  return sha256Hex(new TextEncoder().encode(await sourceListing(files)));
}

export function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(encoded) {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function summarizeAbciLog(log) {
  const lines = String(log || "").split("\n");
  for (const line of lines) {
    const match = line.match(/^\s*0\s+\S+\s+-\s+(.+)$/);
    if (match) return match[1].trim();
  }
  const first = lines.find((line) => line.trim() && !line.startsWith("--="));
  return first ? first.trim() : "query failed";
}

export class QueryError extends Error {}

export function decodeAbciEnvelope(envelope) {
  if (envelope.error) throw new QueryError(`rpc error: ${JSON.stringify(envelope.error)}`);
  const base = envelope?.result?.response?.ResponseBase || {};
  if (base.Error) throw new QueryError(summarizeAbciLog(base.Log));
  return base.Data ? decodeBase64(base.Data) : new Uint8Array();
}

export async function abciQuery(rpc, path, data, fetcher = globalThis.fetch) {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: "suiteseal-web",
    method: "abci_query",
    params: { path, data: encodeBase64(data) },
  });
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetcher(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (!response.ok) throw new QueryError(`rpc answered HTTP ${response.status}`);
      return decodeAbciEnvelope(await response.json());
    } catch (error) {
      if (error instanceof QueryError && !String(error.message).startsWith("rpc answered")) throw error;
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw new QueryError(`cannot reach ${rpc}: ${lastError?.message || lastError}`);
}

export function isSafeFilename(name) {
  return Boolean(name) && name !== "." && name !== ".." && !/[\\/\u0000]/.test(name);
}

export async function fetchPackage(rpc, pkgPath, onProgress = () => {}, fetcher = globalThis.fetch) {
  const listing = new TextDecoder().decode(await abciQuery(rpc, "vm/qfile", pkgPath, fetcher));
  const names = listing.split("\n").map((line) => line.trim()).filter(Boolean);
  if (names.length === 0) throw new QueryError(`${pkgPath} has no files on this network`);
  for (const name of names) {
    if (!isSafeFilename(name)) throw new QueryError(`unsafe file name from the chain: ${name}`);
  }
  const files = new Map();
  let done = 0;
  onProgress(done, names.length);
  await Promise.all(
    names.map(async (name) => {
      files.set(name, await abciQuery(rpc, "vm/qfile", `${pkgPath}/${name}`, fetcher));
      done += 1;
      onProgress(done, names.length);
    }),
  );
  return files;
}

export async function renderJSON(rpc, registry, route, fetcher = globalThis.fetch) {
  const raw = new TextDecoder().decode(await abciQuery(rpc, "vm/qrender", `${registry}:${route}`, fetcher)).trim();
  if (raw === "" || raw === "null") return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new QueryError(`the registry returned something that is not JSON: ${raw.slice(0, 120)}`);
  }
}

export function webBaseFor(rpc) {
  try {
    const host = new URL(rpc).hostname;
    return host.startsWith("rpc.") ? `https://${host.slice(4)}` : null;
  } catch {
    return null;
  }
}

export function webPath(pkgPath) {
  const slash = pkgPath.indexOf("/");
  return slash >= 0 ? pkgPath.slice(slash) : `/${pkgPath}`;
}

export function gnowebLink(config, pkgPath, argument = "") {
  const base = config.gnoweb || webBaseFor(config.rpc);
  if (!base) return null;
  return `${base}${webPath(pkgPath)}${argument ? `:${argument}` : ""}`;
}

export function txLink(config, func, pairs) {
  const base = config.gnoweb || webBaseFor(config.rpc);
  if (!base) return null;
  const query = pairs.map(([name, value]) => `&${name}=${encodeURIComponent(value)}`).join("");
  return `${base}${webPath(config.registry)}$help&func=${func}${query}`;
}

function shellQuote(value) {
  if (value === "") return "''";
  return /^[A-Za-z0-9_\-./:=@%+,]+$/.test(value) ? value : `'${value.replace(/'/g, `'"'"'`)}'`;
}

export function gnokeyCommand(config, func, pairs) {
  const parts = ["gnokey", "maketx", "call", "-pkgpath", config.registry, "-func", func];
  for (const [, value] of pairs) parts.push("-args", value);
  parts.push("-gas-wanted", config.gasWanted, "-gas-fee", config.gasFee, "-broadcast", "-chainid", config.chainId, "-remote", config.rpc);
  return `${parts.map(shellQuote).join(" ")} "$GNO_KEY_NAME"`;
}

export function checkCommand(pkgPath, sealId) {
  return `python3 tool/suiteseal.py check --pkgpath ${pkgPath}${sealId ? ` --seal ${sealId}` : ""}`;
}

export function bestSealOf(state) {
  if (!state || !Array.isArray(state.seals)) return null;
  return state.seals.find((seal) => seal.id === state.best_seal) || null;
}

export function matchSeals(state, digest) {
  const seals = state && Array.isArray(state.seals) ? state.seals : [];
  return seals.map((seal) => ({ seal, matches: seal.source_hash === digest }));
}

export function shortAddress(address) {
  const text = String(address || "");
  return text.length <= 14 ? text : `${text.slice(0, 8)}…${text.slice(-4)}`;
}

export function shortHash(hash) {
  const text = String(hash || "");
  return text.length <= 16 ? text : `${text.slice(0, 10)}…${text.slice(-6)}`;
}

export function formatBytes(count) {
  if (count < 1024) return `${count} B`;
  if (count < 1024 * 1024) return `${(count / 1024).toFixed(1)} KB`;
  return `${(count / 1024 / 1024).toFixed(2)} MB`;
}

export function formatTime(unixSeconds) {
  if (!unixSeconds) return "–";
  const date = new Date(unixSeconds * 1000);
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function plural(count, noun, many = `${noun}s`) {
  return `${count} ${count === 1 ? noun : many}`;
}
