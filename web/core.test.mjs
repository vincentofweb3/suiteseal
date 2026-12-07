import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  bestSealOf,
  checkCommand,
  decodeAbciEnvelope,
  encodeBase64,
  gnokeyCommand,
  isPkgPath,
  isSafeFilename,
  isTestFile,
  matchSeals,
  QueryError,
  sourceHash,
  sourceListing,
  summarizeAbciLog,
  txLink,
  webBaseFor,
} from "./core.js";

const encoder = new TextEncoder();
const config = {
  rpc: "https://rpc.onyx.testnets.gno.land:443",
  chainId: "onyx-1",
  registry: "gno.land/r/nym-suiteseal001/v0",
  gasWanted: "10000000",
  gasFee: "10000ugnot",
};

const checks = [];
const check = (name, run) => checks.push([name, run]);

check("one empty file matches the pinned vector", async () => {
  const files = new Map([["x", new Uint8Array()]]);
  assert.equal(await sourceHash(files), "f12c9c548b94d5f1ffd46d951f3b28929b80f9476a3834d55cf01f51f3a5d4f4");
});

check("three files match the vector shared with the CLI", async () => {
  const files = new Map([
    ["x_test.gno", encoder.encode('package x\n\nimport "testing"\n')],
    ["gnomod.toml", encoder.encode('module = "gno.land/p/demo/x"\n')],
    ["x.gno", encoder.encode("package x\n")],
  ]);
  assert.equal(await sourceHash(files), "eebe8801058269b041b90f0393443b47b83cdd5e64c0093d21a02c6fb154e416");
  assert.ok((await sourceListing(files)).startsWith("") && (await sourceListing(files)).split("\n")[0].endsWith("  gnomod.toml"));
});

check("a local directory hashes the same as the CLI digest", async () => {
  const directory = process.env.SUITESEAL_DIGEST_DIR;
  const expected = process.env.SUITESEAL_DIGEST_EXPECTED;
  if (!directory || !expected) return;
  const files = new Map();
  for (const name of await readdir(directory)) files.set(name, new Uint8Array(await readFile(path.join(directory, name))));
  assert.equal(await sourceHash(files), expected);
});

check("package paths are validated like the realm does", () => {
  for (const good of ["gno.land/p/nt/avl/v0", "gno.land/r/nym-suiteseal001/v0", "gno.land/r/demo/foo_bar"]) assert.ok(isPkgPath(good), good);
  for (const bad of ["gno.land", "gno.land/x/y", "gno.land/p/", "Gno.land/p/x", "gno.land/p/x y", "https://gno.land/p/x"]) assert.ok(!isPkgPath(bad), bad);
});

check("file helpers", () => {
  assert.ok(isTestFile("a_test.gno") && isTestFile("z_0_filetest.gno") && !isTestFile("a.gno"));
  for (const bad of ["", "..", "a/b", "a\\b"]) assert.ok(!isSafeFilename(bad), bad);
});

check("links and commands match the CLI", () => {
  assert.equal(webBaseFor(config.rpc), "https://onyx.testnets.gno.land");
  assert.equal(
    txLink(config, "Confirm", [["id", "3"], ["toolchain", "gno v1.8.0"]]),
    "https://onyx.testnets.gno.land/r/nym-suiteseal001/v0$help&func=Confirm&id=3&toolchain=gno%20v1.8.0",
  );
  const command = gnokeyCommand(config, "Seal", [["pkgPath", "gno.land/p/x/y"], ["note", ""]]);
  assert.ok(command.includes("-args gno.land/p/x/y -args ''"), command);
  assert.ok(command.endsWith('"$GNO_KEY_NAME"'));
  assert.equal(checkCommand("gno.land/p/x/y", 4), "python3 tool/suiteseal.py check --pkgpath gno.land/p/x/y --seal 4");
});

check("abci envelopes decode and errors summarize", () => {
  const data = encodeBase64("hello");
  assert.equal(new TextDecoder().decode(decodeAbciEnvelope({ result: { response: { ResponseBase: { Data: data } } } })), "hello");
  assert.throws(
    () => decodeAbciEnvelope({ result: { response: { ResponseBase: { Error: {}, Log: "x\n  0  vm.go:1 - package not found\n" } } } }),
    (error) => error instanceof QueryError && error.message === "package not found",
  );
  assert.equal(summarizeAbciLog(""), "query failed");
});

check("registry state helpers", () => {
  const state = {
    best_seal: 2,
    seals: [
      { id: 1, source_hash: "a".repeat(64) },
      { id: 2, source_hash: "b".repeat(64) },
    ],
  };
  assert.equal(bestSealOf(state).id, 2);
  assert.deepEqual(matchSeals(state, "b".repeat(64)).map((entry) => entry.matches), [false, true]);
  assert.equal(bestSealOf(null), null);
});

let failed = 0;
for (const [name, run] of checks) {
  try {
    await run();
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}\n  ${error.message}`);
  }
}
console.log(failed ? `web core: FAIL (${failed} of ${checks.length})` : `web core: PASS (${checks.length} checks)`);
process.exit(failed ? 1 : 0);
