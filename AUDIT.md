# Audit: SuiteSeal

## Status

The realm, the checker, the web app and the scripts work, and every offline check passes. The
checker has also run against live Onyx packages. **The registry realm is not deployed.** No
transaction has been signed or broadcast, no transaction hash exists, and the gas parameters are
unverified `[UNKNOWN]`. Deployment needs a human with a funded `onyx-1` key; see `docs/DEPLOY.md`.

## What changed on 2026-12-05 and 2026-12-06

The project moved from *manifest attestations* (a hash of a local directory, attested by its
author) to **verified test seals for packages deployed on Gno.land**. The checker downloads a
package from the chain, re-runs its tests against those bytes, and records the result. Other
addresses confirm or dispute it.

- **Realm**, rewritten as `realm/suiteseal.gno`, `realm/render.gno` and `realm/json.gno`:
  - Transactions: `Seal`, `Confirm`, `Dispute`, `Withdraw` and `Request`, plus an admin-only
    `SetHomepage` that cannot touch seals.
  - Read API: `Status`, `IsSealed`, `IsConfirmed`, `BestSeal`, `GetSeal` (returns a copy),
    `SealIDs` and the totals.
  - Caller identity comes from `cur.Previous().Address()` instead of `unsafe.OriginCaller()`.
    This closes the earlier risk that another realm could act in the signer's name.
  - Bounds: 16 seals per package, 64 votes per seal, 64 requesters per request; list views stop
    at 50 rows and the home page at 10. The verifier and request rankings keep only the rows they
    show, so their cost grows linearly with the number of entries.
  - gnoweb pages: home, seals, requests, verifiers, one page per seal and per package. They use
    gnoweb buttons and alerts, and `$help` transaction links that Adena signs.
  - JSON views escape `<`, `>`, `&`, control characters, U+2028 and U+2029.
  - Module path changed to `gno.land/r/nym-suiteseal001/v0`. See `AGENTS.md` and
    `docs/DEPLOY.md`.
- **Checker** `tool/suiteseal.py` (standard library only), with commands `check`, `status`,
  `fetch`, `digest` and `selftest`:
  - `check` fetches the package over JSON-RPC `vm/qfile`, runs `gno mod download` and
    `gno test -v`, and computes the `suiteseal-src/1` source hash.
  - It then reads the registry and plans the next step (seal, confirm or dispute). It prints a
    gnoweb link and a gnokey command for that step, or a JSON report with `--json`.
- **Web app** `web/`, static with no build step:
  - Fetches any package from the RPC and computes the same source hash in the browser
    (WebCrypto).
  - Shows the registry state, and marks which seals match the bytes on chain right now.
  - Signs seals, confirmations, disputes and requests with Adena, and falls back to gnoweb links
    and gnokey commands.
  - `web/core.test.mjs` checks the browser implementation against the same pinned vectors as
    the Python one.
- **Scripts:**
  - `scripts/deploy.sh`: tests, preflight, publish, re-test of the chain copy, self-seal, and an
    optional `SetHomepage`. Flags: `--dry-run`, `--estimate`, `--skip-publish`, `--skip-seal`
    and `--skip-tests`.
  - `scripts/verify-onchain.sh`: shows the registry's view of a package next to the chain's
    source.
  - `scripts/check.sh`: now also runs the web core tests.
  - `Makefile` targets updated. `.github/workflows/check.yml` and
    `.github/workflows/pages.yml` added.
- **Removed:** `attestations/suiteseal-realm.manifest.json` and
  `attestations/suiteseal-realm.attestation.json`. They were the old format and nothing reads
  them anymore.
- **Docs:** README, `docs/DEPLOY.md`, `docs/DEMO.md`, `docs/FACTS.md` and this file rewritten.

## Validation observed in this environment

| Command | Result |
|---|---|
| `scripts/check.sh` | `realm tests: PASS`, `realm format: PASS`, `checker selftest: PASS`, `web core: PASS`, `scripts: PASS`; exit 0 |
| `gno test -v ./realm` (GNOROOT=tools/gnoroot) | 25 `--- PASS`, 0 `--- FAIL`, `ok ./realm` |
| `gno fmt -diff ./realm` | no diff |
| `python3 tool/suiteseal.py selftest` | `selftest: PASS` |
| `node web/core.test.mjs` | `web core: PASS (8 checks)` |
| root `./scripts/validate.sh` | `04-suiteseal-gnoland PASS selftest+realm+fmt`; exit 0 |
| `python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/grc20/v0` | 12 files, 7 test files, `✔ 19 passed in 29.1s`, hash `c758842c…a59a88`, plan `SEAL`, registry `not deployed on this network yet` |
| `python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/avl/v0` | 10 files, 5 test files, 82 passed, hash `919bd770…4e897a7473` |
| `python3 tool/suiteseal.py digest --pkgpath gno.land/p/nt/avl/v0` | `919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473` |
| `web/core.js` in node on the same live files | the same hash |
| web app in headless Chromium against live Onyx | inspected `gno.land/p/nt/avl/v0` and showed the same hash |
| `GNO_KEY_NAME=suiteseal-deployer scripts/deploy.sh --dry-run` | 25 tests passed, the addpkg and `Seal` calls with the key shown as `"$GNO_KEY_NAME"`; exit 0 |
| same with `SUITESEAL_HOMEPAGE=… --skip-publish --skip-seal` | the `SetHomepage` call only; exit 0 |
| `scripts/deploy.sh --dry-run` without `GNO_KEY_NAME` | `error: GNO_KEY_NAME is not set…`, exit 1 |
| `GNO_KEY_NAME="<12 words>"` and `GNO_KEY_NAME=<64 hex>` | refused, value not printed, exit 1 |
| `GNOHOME=<repo>/realm GNO_KEY_NAME=demo scripts/deploy.sh --dry-run` | `the gnokey home … is inside this repository`, exit 1 |
| `scripts/deploy.sh --bogus` | `unknown flag --bogus`, exit 1 |
| `scripts/verify-onchain.sh` | `✘ QUERY FAILED  package not found: gno.land/r/nym-suiteseal001/v0`, exit 2 |

The web app's registry views (seal blocks, votes, requests, leaderboard, dialogs) were checked in
headless Chromium at desktop and mobile widths. They ran against a local mock RPC that served JSON
produced by the realm's own `Render` in a temporary test, and proxied every other query to Onyx.
Those screenshots are QA only and show no on-chain data.

## What is NOT verified

- **No deployment.** Nothing was published, sealed or broadcast. The deployment link, the
  transaction hashes and the self-seal number do not exist `[UNKNOWN]`.
- **Gas and deposit.** The defaults (`50000000`/`50000ugnot` to publish, `10000000`/`10000ugnot`
  per call) have not been confirmed by any transaction `[UNKNOWN]`.
- **Live branches of `deploy.sh`.** These were written against the v1.8.0 source and never run
  against a node, because no funded key exists here:
  - the preflight, `--estimate` and the broadcasts;
  - the parsing of `OK!`, `TX HASH:` and `GAS USED:`;
  - the re-test of the published realm and the seal-id lookup.
  The lookup was run on its own against the undeployed path and returned an empty id.
- **Adena signing.** No wallet was available in the headless browser, so `AddEstablish`,
  `GetAccount` and `DoContract` were never called. The code follows the Adena documentation
  `[VERIFIED: https://docs.adena.app/integrations/transactions/sign-and-send-a-transaction.md]`.
- **gnoweb rendering of the realm on a real node.** The realm's markdown was checked by tests and
  by reading it. It was never served by gnoweb, because the realm is not deployed.
- **GitHub workflows.** `check.yml` and `pages.yml` have never run.
- **Local-chain rehearsal skipped.** Downloading `gnodev` was blocked by this environment's
  permission classifier.
- **Not installed here:** `make` (Makefile targets were run as their underlying commands) and
  `shellcheck` (scripts got `bash -n` only).
- **Platforms.** Only Linux x86_64 ran. The macOS keybase path and bash 3.2 compatibility are
  untested.

## Gno behaviours found while building this

- `testing.SetRealm(testing.NewUserRealm(addr))` changes the caller only for the frame that calls
  it. Inside a helper or a closure it has no effect on the test's next `cross(cur)` call
  `[VERIFIED: local runs, 2026-12-05]`.
- A panic inside a `cross(cur)` call becomes an abort, which the builtin `revive` catches in
  tests `[VERIFIED: local runs, 2026-12-05]`.
- A crossing function's first argument must be `cur` or `cross(rlm)`. A realm made with
  `testing.MakeRealm` cannot be passed `[VERIFIED: local run, 2026-12-05]`.
- In tests, `cur.Previous()` inside `init(cur realm)` has an empty address, so the admin test
  sets `admin` explicitly `[VERIFIED: local run, 2026-12-05]`.
- A type cannot share a name with a function in the same package, hence `SealRecord` next to
  `Seal` `[VERIFIED: local run, 2026-12-05]`.
- Published packages keep their `_test.gno` and `_filetest.gno` files, and
  `gno mod download -remote-overrides gno.land=<rpc>` followed by `gno test` re-runs them
  `[VERIFIED: local runs, 2026-12-06]`.

## Risks

- **A seal is a claim.** The chain cannot see a test run. The registry requires confirmations to
  match the seal's hash and test count, and to come from another address. Trust comes from
  independent confirmations.
- **Sybil confirmations.** One person with several funded addresses can confirm their own seal.
  Voter lists and the leaderboard are public, but nothing prevents it.
- **Imports resolve through gno's loader.** The package under test is always the chain's copy.
  Its dependencies may come from the local `GNOROOT` `[ASSUMPTION]`.
- **Testnet resets.** Onyx may be reset, and seals with it `[ASSUMPTION]`.
- **Ranking cost.** The home page and `json` read every verifier and every open request to rank
  them. The cost is linear and bounded by the 3,000,000,000 per-query gas budget. At very large
  counts the leaderboard would need an index `[ASSUMPTION]`.
- **Name squatting.** Someone else can register `nym-suiteseal001` first. The fallback is the
  deployer's address namespace.
- **Trust-on-first-use toolchain pin.** GitHub publishes no checksum for codeload archives, so the
  pinned source-tarball sha256 records what this environment downloaded.
- **Key hygiene.** A key whose mnemonic has been shown anywhere, chat included, must not be
  funded. Delete it and create a new one.

## Next steps for a human

1. `./scripts/install-gno.sh` and `./scripts/check.sh`.
2. `tools/bin/gnokey add <name>` in your own terminal. Never paste the mnemonic anywhere. Fund
   the address from the faucet.
3. Register `nym-suiteseal001` (`docs/DEPLOY.md`, step 4).
4. `scripts/deploy.sh --dry-run`, then `--estimate`, then `scripts/deploy.sh`.
5. `scripts/verify-onchain.sh`, then copy the link and the hashes from
   `attestations/deployment.json` into the README and the submission.
6. Publish the repository, enable GitHub Pages, and set the homepage (`docs/DEPLOY.md`, step 8).
7. Seal a few real packages, ask other builders to confirm them, and record the video from
   `docs/DEMO.md`.
