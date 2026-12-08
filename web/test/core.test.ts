import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import {
  abciQueryURL,
  bestSealOf,
  checkCommand,
  decodeAbciEnvelope,
  encodeBase64,
  gnokeyCommand,
  isNotFound,
  isPkgPath,
  isSafeFilename,
  isTestFile,
  matchSeals,
  normalizeInput,
  pathFromSegments,
  percent,
  QueryError,
  relativeTime,
  isAddress,
  parseUgnot,
  formatGnot,
  addressHue,
  filterScan,
  healthHref,
  pageWindow,
  isoFromUnix,
  walletAccepted,
  walletProblem,
  parseScanQuery,
  scanResultOf,
  sourceHash,
  sourceLink,
  sourceListing,
  statusOf,
  summarizeAbciLog,
  summarizeFiles,
  txLink,
  webBaseFor,
} from "../lib/core.ts";

const encoder = new TextEncoder();
const config = {
  network: "Onyx testnet",
  rpc: "https://rpc.onyx.testnets.gno.land:443",
  gnoweb: "https://onyx.testnets.gno.land",
  chainId: "onyx-1",
  registry: "gno.land/r/nym-suiteseal001/suiteseal/v0",
  gasWanted: "30000000",
  gasFee: "30000ugnot",
};

test("one empty file matches the pinned vector", async () => {
  const files = new Map([["x", new Uint8Array()]]);
  assert.equal(await sourceHash(files), "f12c9c548b94d5f1ffd46d951f3b28929b80f9476a3834d55cf01f51f3a5d4f4");
});

test("three files match the vector shared with the CLI", async () => {
  const files = new Map([
    ["x_test.gno", encoder.encode('package x\n\nimport "testing"\n')],
    ["gnomod.toml", encoder.encode('module = "gno.land/p/demo/x"\n')],
    ["x.gno", encoder.encode("package x\n")],
  ]);
  assert.equal(await sourceHash(files), "eebe8801058269b041b90f0393443b47b83cdd5e64c0093d21a02c6fb154e416");
  assert.ok((await sourceListing(files)).split("\n")[0].endsWith("  gnomod.toml"));
  const summary = await summarizeFiles(files);
  assert.deepEqual(summary.map((file) => [file.name, file.test]), [["gnomod.toml", false], ["x.gno", false], ["x_test.gno", true]]);
});

test("a local directory hashes the same as the CLI digest", async (context) => {
  const directory = process.env.SUITESEAL_DIGEST_DIR;
  const expected = process.env.SUITESEAL_DIGEST_EXPECTED;
  if (!directory || !expected) {
    context.skip("set SUITESEAL_DIGEST_DIR and SUITESEAL_DIGEST_EXPECTED to compare with the CLI");
    return;
  }
  const files = new Map<string, Uint8Array>();
  for (const name of await readdir(directory)) files.set(name, new Uint8Array(await readFile(path.join(directory, name))));
  assert.equal(await sourceHash(files), expected);
});

test("package paths are validated like the realm does", () => {
  for (const good of ["gno.land/p/nt/avl/v0", "gno.land/r/nym-suiteseal001/suiteseal/v0", "gno.land/r/demo/foo_bar"]) assert.ok(isPkgPath(good), good);
  for (const bad of ["gno.land", "gno.land/x/y", "gno.land/p/", "Gno.land/p/x", "gno.land/p/x y", "https://gno.land/p/x", 42]) assert.ok(!isPkgPath(bad), String(bad));
});

test("file helpers", () => {
  assert.ok(isTestFile("a_test.gno") && isTestFile("z_0_filetest.gno") && !isTestFile("a.gno"));
  for (const bad of ["", ".", "..", "a/b", "a\\b", `a${String.fromCharCode(0)}b`]) assert.ok(!isSafeFilename(bad), JSON.stringify(bad));
  assert.ok(isSafeFilename("tree_test.gno"));
});

test("user input becomes a package path", () => {
  assert.equal(normalizeInput("  gno.land/p/nt/avl/v0/ "), "gno.land/p/nt/avl/v0");
  assert.equal(normalizeInput("p/nt/avl/v0"), "gno.land/p/nt/avl/v0");
  assert.equal(normalizeInput("/r/gnoland/blog"), "gno.land/r/gnoland/blog");
  assert.equal(normalizeInput("https://onyx.testnets.gno.land/r/gnoland/blog:posts"), "gno.land/r/gnoland/blog");
  assert.equal(normalizeInput("https://onyx.testnets.gno.land/r/gnoland/blog$source"), "gno.land/r/gnoland/blog");
  assert.equal(normalizeInput("https://suiteseal.example/pkg/gno.land/p/nt/avl/v0"), "gno.land/p/nt/avl/v0");
  assert.equal(pathFromSegments(["gno.land", "p", "nt", "avl", "v0.svg"]), "gno.land/p/nt/avl/v0");
});

test("links and commands match the CLI", () => {
  assert.equal(webBaseFor(config.rpc), "https://onyx.testnets.gno.land");
  assert.equal(
    txLink(config, "Confirm", [["id", "3"], ["toolchain", "gno v1.8.0"]]),
    "https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0$help&func=Confirm&id=3&toolchain=gno%20v1.8.0",
  );
  assert.equal(sourceLink(config, "gno.land/r/gnoland/blog"), "https://onyx.testnets.gno.land/r/gnoland/blog$source");
  assert.equal(sourceLink(config, "gno.land/p/nt/avl/v0"), "https://onyx.testnets.gno.land/p/nt/avl/v0");
  const command = gnokeyCommand(config, "Seal", [["pkgPath", "gno.land/p/x/y"], ["note", ""]]);
  assert.ok(command.includes("-args gno.land/p/x/y -args ''"), command);
  assert.ok(command.endsWith('"$GNO_KEY_NAME"'));
  assert.equal(checkCommand("gno.land/p/x/y", 4), "python3 tool/suiteseal.py check --pkgpath gno.land/p/x/y --seal 4");
});

test("abci queries use the cacheable GET form", () => {
  const url = abciQueryURL(`${config.rpc}/`, "vm/qfile", "gno.land/p/x");
  assert.equal(url, "https://rpc.onyx.testnets.gno.land:443/abci_query?path=%22vm%2Fqfile%22&data=0x676e6f2e6c616e642f702f78");
});

test("abci envelopes decode and errors summarize", () => {
  const data = encodeBase64("hello");
  assert.equal(new TextDecoder().decode(decodeAbciEnvelope({ result: { response: { ResponseBase: { Data: data } } } })), "hello");
  assert.throws(
    () => decodeAbciEnvelope({ result: { response: { ResponseBase: { Error: {}, Log: "x\n  0  vm.go:1 - package not found\n" } } } }),
    (error: unknown) => error instanceof QueryError && error.message === "package not found" && !error.transient,
  );
  assert.equal(summarizeAbciLog(""), "query failed");
  assert.equal(summarizeAbciLog("--= Error =--\nData: suiteseal: test count does not match the seal\nMsg Traces:"), "suiteseal: test count does not match the seal");
  assert.ok(isNotFound(new QueryError("package not found")) && !isNotFound(new QueryError("rpc answered HTTP 502", true)));
});

test("registry state helpers", () => {
  const seal = (id: number, hash: string) => ({ id, source_hash: hash }) as never;
  const state = { best_seal: 2, seals: [seal(1, "a".repeat(64)), seal(2, "b".repeat(64))] };
  assert.equal(bestSealOf(state)?.id, 2);
  assert.deepEqual(matchSeals(state, "b".repeat(64)).map((entry) => entry.matches), [false, true]);
  assert.deepEqual(matchSeals(state, null).map((entry) => entry.matches), [null, null]);
  assert.equal(bestSealOf(null), null);
  assert.equal(statusOf("bogus").label, "Unsealed");
  assert.equal(scanResultOf("pass").tone, "good");
  assert.equal(percent(1, 3), "33.3%");
  assert.equal(percent(1, 0), "–");
});

test("relative times read naturally", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  assert.equal(relativeTime("2026-12-07T11:59:30Z", now), "just now");
  assert.equal(relativeTime("2026-12-07T11:59:00Z", now), "1 minute ago");
  assert.equal(relativeTime("2026-12-07T07:00:00Z", now), "5 hours ago");
  assert.equal(relativeTime("2026-12-05T12:00:00Z", now), "2 days ago");
  assert.equal(relativeTime("2026-12-07T13:00:00Z", now), "just now");
  assert.equal(relativeTime("not a date", now), "–");
  assert.equal(relativeTime(null, now), "–");
});

test("wallet values parse and format", () => {
  assert.equal(isAddress("g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0"), true);
  assert.equal(isAddress("g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr"), false);
  assert.equal(isAddress("g1LAHFATU8CZEUT3706DRV7A63JRJXV0Q57U9DR0"), false);
  assert.equal(isAddress("cosmos1lahfatu8czeut3706drv7a63jrjxv0q57u9d"), false);
  assert.equal(parseUgnot("88101900ugnot"), 88101900);
  assert.equal(parseUgnot("5foo,100ugnot"), 100);
  assert.equal(parseUgnot(""), 0);
  assert.equal(parseUgnot(null), 0);
  assert.equal(formatGnot(88101900), "88.10 GNOT");
  assert.equal(formatGnot(0), "0.00 GNOT");
  const hue = addressHue("g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0");
  assert.ok(hue >= 0 && hue < 360);
  assert.equal(hue, addressHue("g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0"));
});

test("health queries round-trip, sort and page", () => {
  const query = parseScanQuery({ result: "fail", kind: "r", q: " AVL ", sort: "passed", page: "2" });
  assert.deepEqual(query, { result: "fail", kind: "r", q: "avl", sort: "passed", page: 2 });
  assert.equal(healthHref(query, {}), "/health?result=fail&kind=r&q=avl&sort=passed");
  assert.equal(healthHref(query, { page: 3 }), "/health?result=fail&kind=r&q=avl&sort=passed&page=3");
  assert.equal(healthHref(parseScanQuery({ sort: "nonsense", result: "bogus" }), {}), "/health");
  const entry = (pkg_path: string, result: "pass" | "fail", passed: number, seconds: number) => ({ pkg_path, result, passed, seconds, scanned_at: "" });
  const packages = [entry("gno.land/p/a", "pass", 5, 1), entry("gno.land/p/b", "fail", 9, 3), entry("gno.land/r/c", "pass", 20, 2)];
  const base = parseScanQuery({});
  assert.deepEqual(filterScan({ packages }, base).entries.map((e) => e.pkg_path), ["gno.land/p/b", "gno.land/p/a", "gno.land/r/c"]);
  assert.deepEqual(filterScan({ packages }, { ...base, sort: "passed" }).entries.map((e) => e.passed), [20, 9, 5]);
  assert.deepEqual(filterScan({ packages }, { ...base, sort: "time" }).entries.map((e) => e.seconds), [3, 2, 1]);
  assert.equal(filterScan({ packages }, { ...base, kind: "r" }).total, 1);
  assert.deepEqual(pageWindow(1, 1), [1]);
  assert.deepEqual(pageWindow(1, 67), [1, 2, null, 67]);
  assert.deepEqual(pageWindow(30, 67), [1, null, 29, 30, 31, null, 67]);
  assert.deepEqual(pageWindow(3, 4), [1, 2, 3, 4]);
});

test("unix seconds become ISO times", () => {
  assert.equal(isoFromUnix(1796669100), "2026-12-07T18:45:00.000Z");
  assert.equal(isoFromUnix(0), null);
  assert.equal(isoFromUnix(null), null);
  assert.equal(isoFromUnix(Number.NaN), null);
});

test("wallet responses are read by type, not by code", () => {
  assert.equal(walletAccepted({ status: "success", type: "CONNECTION_SUCCESS" }), true);
  assert.equal(walletAccepted({ status: "failure", type: "ALREADY_CONNECTED" }), true);
  assert.equal(walletAccepted({ status: "failure", type: "UNADDED_NETWORK" }), false);
  assert.equal(walletAccepted({ status: "failure", type: "TRANSACTION_FAILED" }), false);
  assert.equal(walletAccepted(null), false);
  assert.match(walletProblem({ type: "NO_ACCOUNT" }), /no account yet/);
  assert.match(walletProblem({ type: "CONNECTION_REJECTED" }), /rejected/);
  assert.match(walletProblem({ type: "UNRESOLVED_TRANSACTION_EXISTS" }), /still open/);
  assert.equal(walletProblem({ type: "SOMETHING_NEW", message: "Raw message" }), "Raw message");
  assert.equal(walletProblem(undefined), "Adena did not complete the request.");
});
