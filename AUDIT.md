# Audit: SuiteSeal

## Status

The realm, the checker, the testnet scanner, the web app and the scripts work, and every offline
check passes. The checker and the scanner have also run against live Onyx packages, and the web app
has been built and served locally against the live chain. **The registry realm is live on Onyx**
at `gno.land/r/nym-suiteseal001/suiteseal/v0` and seals itself as seal #1, matching the chain's
source; every transaction is in `attestations/deployment.json` and `docs/DEPLOY.md`.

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
  - Module path changed to `gno.land/r/nym-suiteseal001/v0`, later `…/suiteseal/v0` (below). See `AGENTS.md` and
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

## What changed on 2026-12-07

- **Web app rebuilt as a Next.js 16 app** (`web/`, App Router, TypeScript), to be hosted on
  Vercel. The static `index.html`, `app.js`, `core.js`, `config.js` and `style.css` were
  replaced; `web/lib/core.ts` carries the same source hash and is tested against the same pinned
  vectors.
  - `/pkg/<path>`: server-rendered from the chain, revalidated every 60 seconds, with a button
    that re-computes the hash in the visitor's browser.
  - `/seal/<id>`, `/health` (filters and pagination on the server), `/developers`.
  - `/badge/<path>` SVG badges, `/og/<path>` share images, and a JSON API under `/api/` with
    open CORS and CDN cache headers.
  - After an Adena transaction a server action invalidates the cached registry reads, so the next
    render shows the new state.
- **Testnet scanner** `tool/scan.py` (standard library only): `run`, `merge`, `list` and
  `selftest`. Sharded, parallel, with per-package time limits, a time budget and reuse of stable
  results from the previous scan.
- **Workflows:** `check.yml` now also installs, tests, typechecks and builds the web app.
  `scan.yml` runs the scanner daily in 12 shards and publishes to the `scan-latest` release.
  `pages.yml` was removed before the first push.
- `tool/suiteseal.py`: a timeout while downloading dependencies is now reported as a timeout
  instead of an exception.
- `scripts/check.sh` runs the scanner selftest and the web unit tests; `Makefile` gained
  `web-install`, `web-build` and `scan-sample`, and `serve` runs `next dev`.

## What changed later on 2026-12-07

- The app is live on Vercel at https://suiteseal.vercel.app.
- **Every page renders on request.** Pages call `connection()` instead of using route-level
  revalidation, so `next build` lists `/`, `/developers`, `/health`, `/pkg/…` and `/seal/…` as
  dynamic. Data still comes through per-fetch caches: the registry for 30 seconds, the scan for
  10 minutes, package sources for an hour, the block height for 4 seconds.
- **Landing page rebuilt.** The header shows the network's latest block and refreshes it every 6
  seconds through `/api/status`. The hero walks through a package from the latest scan, picked
  on each request: fetched, hashed, tests passed, sealed or not. Below: totals with captions, the
  health bar with the most tested and the failing packages, the registry (or what it will hold
  before it is deployed), how it works, integration and a closing search.
- The navigation marks the current section, and every page was checked for overflow at 1280,
  768 and 390 pixels.
- **Interface pass after the deployment.**
  - The **Connect Adena** button became **Connect wallet**. It opens a dialog that says what a
    wallet is for, detects Adena, and links to its install page when it is missing. Once
    connected, a menu shows the address, the balance from the new `/api/account/<address>` route
    and the network; the connection is remembered and follows Adena's `changedAccount` and
    `changedNetwork` events.
  - The one-line footer became four link columns, a live line with the registry and scan totals
    streamed behind `Suspense`, and the commit the site was built from.
  - `/developers` gained an API playground, a badge builder and an in-page navigation that
    follows the scroll.
  - `/health` filters as you type, sorts by path, result, tests or time, and pages by number.
  - `/seal/<id>` shows a history and the steps to confirm it.
  - Every route has a loading skeleton; the stats count up; relative times tick.
  - A registry watcher refreshes the open page when the chain changes.
  - The recent-seals table no longer clips its last column.
- **First outside tester, 2026-12-09.** A builder the author reports as a different person
  `[ASSUMPTION: reported by the author]` followed the tester guide on a phone, and the author
  passed on two of his screenshots `[VERIFIED: screenshots shared by the author, 2026-12-09]`:
  - A mobile browser with Adena connected to the site as `g1msfsjd…nxgx` on Onyx testnet.
    That is the first wallet connection outside the author's own machine.
  - On `/pkg/gno.land/p/nt/avl/v0`, **Re-check in my browser** reported that the browser
    fetched the files from `rpc.onyx.testnets.gno.land` and got the same hash,
    `919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473`, from 10 files. That is
    an independent recomputation of the source hash, on his device.
  - The API playground returned `200` for `/api/pkg/gno.land/p/nt/avl/v0`.
  - Nothing was written on chain by this tester: at that point seals #1 and #2 had 0 confirmations, and the registry
    lists only the author's two addresses as verifiers `[VERIFIED: vm/qrender json and
    json/seal/1, json/seal/2 on 2026-12-09]`. Confirming needs the checker, which runs on a
    computer, not a phone.
- **Installer retries, 2026-12-15.** An outside review found that `scripts/install-gno.sh` died
  on a slow GitHub download, because it ran a plain `curl -fsSL` with no retry. Downloads now retry
  5 times. They abort a stalled transfer (under 2 KB/s for 30 s) and retry it. Release binaries
  resume where they stopped. The source tarball, generated on the fly by codeload, restarts whole
  instead, because resuming it may not be supported. A failure ends with a message saying what to
  do. A fresh install into an empty folder completed with every checksum verified, in 3 min 49 s on
  a slow connection. A missing file ends with exit 1 and the message `[VERIFIED: local runs on
  2026-12-15]`.
- **First independent confirmation, 2026-12-15.** An outside tester followed Part 6 of
  `docs/TESTER-GUIDE.md`. Their checker printed `CONFIRM seal #2` (82 passed, hash `919bd770…7473`,
  gno v1.8.0), and they signed `Confirm` from `g1nfv4g7p4lg0ytrunx6j9cx3nx0d4vyqhzrztp9` at block 1,875,119 with the note
  "reproduced on Linux". On chain, seal #2 is `confirmed` with that one vote, the package
  `gno.land/p/nt/avl/v0` is `confirmed`, and `IsConfirmed("gno.land/p/nt/avl/v0", 1)` returns
  `true`. The registry holds 3 seals, 1 confirmation, 0 disputes and 3 verifiers `[VERIFIED: vm/qrender json/seal/2 and vm/qeval IsConfirmed on 2026-12-15]`. The
  tester agreed to be listed here by address only.
- **Theme toggle, 2026-12-08.** A header button switches between light and dark, and a footer
  selector offers System, Light and Dark. In headless Chromium, with the OS in light and in dark
  mode, each switch changed the body background between `rgb(246, 245, 241)` and
  `rgb(18, 18, 20)`. The choice was stored, applied by `DOMContentLoaded` on the next page, and
  System cleared it. There were no hydration warnings. The header stays on one row at 360, 390
  and 430 px.
- **Wallet connection fixed, 2026-12-08.** With Adena installed, the user could not connect. A
  reading of Adena 1.23.1, the version in the Chrome Web Store, showed that Adena adds
  `window.adena` with a 2.4 MB script, after the page loads and asynchronously. The app stopped
  looking after 2 seconds and could report Adena as missing. Errors were shown as toasts,
  which a modal dialog covers. And `ALREADY_CONNECTED` was matched by code 4001, which
  `UNADDED_NETWORK` and `TRANSACTION_FAILED` share
  `[VERIFIED: local file inject.js and assets/auto-lock-timer-*.js of the downloaded extension]`.
  - The app now looks for Adena for 10 seconds and again on every click.
  - **Connect wallet** asks Adena for approval directly when it is present, and gives up after 2
    minutes without an answer.
  - Adena's answers are read by type. Connection and signing errors appear inside the dialogs,
    and toasts sit in the top layer above them.
  - A stand-in `window.adena` that appears 4 seconds after load and returns Adena's real response
    shapes passed approve, `NO_ACCOUNT`, `CONNECTION_REJECTED`, `UNADDED_NETWORK`, a rejected
    `Confirm` and no wallet at all.
  - Running the real extension in a browser was not permitted in this environment.
  - After the fix, the user connected Adena in Brave to https://suiteseal.vercel.app. The header
    showed the account `g1cu5vpj…hx8s` on Onyx testnet `[VERIFIED: screenshot from the user,
    2026-12-08]`. This wallet belongs to the project's author, like the deployer, so seals it
    signs are the author's own and it must not confirm seal #1.
- **The author's first seals from the web app, 2026-12-08.** The second wallet,
  `g1cu5vpj0k0stgpd59h4mm24pqz2pkv2wngphx8s`, signed two seals through Adena on the site
  `[VERIFIED: /api/seal/2 and /api/seal/3 on 2026-12-08]`. Both are the author's own:
  - Seal #2, `gno.land/p/nt/avl/v0`, block 1,710,553: 82 tests, 10 files, hash `919bd770…7473`.
    The checker run on this machine printed the same.
  - Seal #3, `gno.land/r/nym-headcount001/headcount`, block 1,710,572, claims **82** tests. The
    checker run on the chain's copy printed **24 passed** for the same hash, and the latest
    scan also counted 24. The checker therefore plans `DISPUTE seal #3: test count differs`.
    The 82 was carried over from avl by hand. SuiteSeal caught it, as it is meant to, but the
    seal was wrong. Its sealer withdrew it from the site with Adena: the realm reports seal #3
    as `withdrawn` and the package as `unsealed`
    `[VERIFIED: vm/qrender json/seal/3 and json/pkg/… on 2026-12-08]`.
  - Right after that withdrawal the site still showed "Sealed". Adena 1.23.1 broadcasts with
    `broadcast_tx_sync` unless the request carries `commit: true`
    `[VERIFIED: local file assets/auto-lock-timer-*.js and popup.html-*.js of the extension]`.
    So the site refreshed before the block, cached the old state for 30 seconds, and would also
    have called a transaction "recorded" when the realm rejected it inside the block. Signing now
    sends `commit: true`, so Adena waits for the block and returns the realm's error. The watcher
    also refreshes on status changes of recent seals, withdrawals included.
  - The web app had no way to withdraw a seal and accepted any count. It now shows **Withdraw**
    instead of Confirm and Dispute when the connected address is the sealer. The Seal dialog
    fills in the latest scan's count for the same hash, warns when the typed count differs, and
    signs only after the sealer ticks that their own checker printed that number. Tested with a
    stand-in wallet using the sealer's address: `Withdraw(3)` was sent; another address saw
    Confirm and Dispute; on `ufmt/v0` the count was filled with 122, typing 82 raised the
    warning, and nothing was signed without the tick.

## The first transactions, 2026-12-07

- The namespace `nym-suiteseal001` is registered to the deployer, at block 1,692,361
  (`TZBQbp8B6Dm3FBQjWpWErYujkHv/YN/9v7UtJTialps=`). The first attempt ran out of gas in gnokey's
  simulation and broadcast nothing.
- `scripts/deploy.sh --estimate` then failed in simulation: Onyx's VM (v1.8.1-rc.1) requires the
  package name to match the last path element before `/vN`, and `gno.land/r/nym-suiteseal001/v0`
  ends in the namespace. The realm moved to `gno.land/r/nym-suiteseal001/suiteseal/v0`, and
  `deploy.sh` now checks the rule offline; `scripts/check.sh` asserts that it rejects the old path.
  Nothing was published.
- `scripts/deploy.sh` published the realm at block 1,695,002 (`BsAmU3yqLhRRlv5afig/AK9tr9W8MNhOLUrlUSCwNEk=`), using 83,535,573 of the
  500,000,000 gas allowed. The re-test of the chain's copy ran immediately and failed because gno
  could not yet download the new realm ("is not available"); the script also printed a Python
  traceback while reading the empty report. Run again a minute later, the check fetched 5 files,
  computed `2c4f5ae4d17472f132035745e0767152e8e548461ad272cef6863ca80dfe93ee` and passed 25 tests.
  `deploy.sh` now retries the check up to 4 times, 10 seconds apart, stops at once if the tests
  themselves fail, and no longer prints a traceback.

## Validation observed in this environment

| Command | Result |
|---|---|
| `scripts/check.sh` (2026-12-07) | `realm tests: PASS`, `realm format: PASS`, `checker selftest: PASS`, `scanner selftest: PASS`, `web tests: PASS`, `scripts: PASS`; exit 0 |
| `gno test -v ./realm` (GNOROOT=tools/gnoroot) | 25 `--- PASS`, 0 `--- FAIL`, `ok ./realm` |
| `gno fmt -diff ./realm` | no diff |
| `python3 tool/suiteseal.py selftest` | `selftest: PASS` |
| `npm test` in `web/` | 13 tests: 12 pass, 1 skipped (the optional check against a local digest directory) |
| `npm run typecheck` in `web/` | no errors |
| `npx next build` in `web/` | compiled, 12 static pages generated, every dynamic route listed |
| `npx next build` after the landing rebuild | `/`, `/developers`, `/health`, `/pkg/[...path]`, `/seal/[id]` and every API route marked `ƒ` (dynamic) |
| `next start` against live Onyx, headless Chromium | block height shown in the header (`#1,689,832`), 4 different spotlight packages in 4 loads, the closing search validated input and navigated, the current nav link marked, 0 px overflow on 6 pages at 1280, 768 and 390 px, no page errors |
| `curl https://suiteseal.vercel.app/…` | `/`, `/health`, `/developers`, a package page, `/api/health` and a badge answered 200; badge markdown uses `https://suiteseal.vercel.app` |
| `next start` after the interface pass, headless Chromium, light and dark | wallet dialog reports Adena "Not installed" (no extension in that browser); typing `moultest` in `/health` moved the URL to `?q=moultest` with 348 results and a sort click to `&sort=passed`; the playground returned 200 for `/api/pkg/gno.land/p/nt/avl/v0`, `/api/seal/1` and `/api/account/<deployer>` (`88.10 GNOT`, 4 transactions); the badge builder followed a typed path; 0 px overflow on 5 pages at 390 px; no page errors |
| `npm test` in `web/` after the interface pass | 17 tests: 16 pass, 1 skipped; new tests cover wallet values, health query round trips, sorting and page windows |
| `npm test` in `web/` after the wallet fix | 18 tests: 17 pass, 1 skipped; Adena responses are read by type |
| `next start` with the p/nt scan file, every route by curl | pages 200 (404 for `/seal/99` and an unknown URL), API JSON with CORS, badges `image/svg+xml` with `s-maxage=300`, share images `image/png`, 400 and 404 JSON for bad input |
| `python3 tool/scan.py selftest` | `scan selftest: PASS` |
| `python3 tool/scan.py run --prefix gno.land/p/nt/` | 31 packages: 28 pass, 2 no tests, 1 timeout (`bptree/v0`), 780 tests passed |
| `python3 tool/scan.py list --count` | `gno.land/p/ 900`, `gno.land/r/ 2442` |
| GitHub Actions `Check`, run 47775801142 | `check` and `web` jobs green: realm tests, selftests, 12 web tests, typecheck, `next build` |
| GitHub Actions `Testnet scan`, run 47775994818 | 12 shards and `publish` green; `merged 12 shards: 3346 packages · pass 1676 · fail 87 · no_tests 1555 · error 28 · timeout 0 · pending 0 · 20631 tests passed`; `latest.json` 1,029,937 bytes and `history.json` uploaded to the `scan-latest` release |
| `next start` reading the published release (no local file) | `/api/health` returned the same summary; `/health?result=fail` listed 87 results; a failing package page and the scan badge rendered |
| root `./scripts/validate.sh` | `04-suiteseal-gnoland PASS selftest+realm+fmt`; exit 0 |
| `python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/grc20/v0` | 12 files, 7 test files, `✔ 19 passed in 29.1s`, hash `c758842c…a59a88`, plan `SEAL`, registry `not deployed on this network yet` |
| `python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/avl/v0` | 10 files, 5 test files, 82 passed, hash `919bd770…4e897a7473` |
| `python3 tool/suiteseal.py digest --pkgpath gno.land/p/nt/avl/v0` | `919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473` |
| `web/core.js` in node on the same live files | the same hash |
| web app in headless Chromium against live Onyx | inspected `gno.land/p/nt/avl/v0` and showed the same hash |
| Next.js app in headless Chromium, **Re-check in my browser** on `avl/v0` | `✓ Your browser fetched the files … and got the same hash` (files proxied from Onyx through the mock RPC) |
| Next.js app, search box given a gnoweb URL | navigated to `/pkg/gno.land/p/nt/ufmt/v0` |
| Next.js app at 390 px wide: home, package, health | 0 px horizontal overflow, no page errors |
| `GNO_KEY_NAME=suiteseal-deployer scripts/deploy.sh --dry-run` | 25 tests passed, the addpkg and `Seal` calls with the key shown as `"$GNO_KEY_NAME"`; exit 0 |
| same with `SUITESEAL_HOMEPAGE=… --skip-publish --skip-seal` | the `SetHomepage` call only; exit 0 |
| `scripts/deploy.sh --dry-run` without `GNO_KEY_NAME` | `error: GNO_KEY_NAME is not set…`, exit 1 |
| `GNO_KEY_NAME="<12 words>"` and `GNO_KEY_NAME=<64 hex>` | refused, value not printed, exit 1 |
| `GNOHOME=<repo>/realm GNO_KEY_NAME=demo scripts/deploy.sh --dry-run` | `the gnokey home … is inside this repository`, exit 1 |
| `scripts/deploy.sh --bogus` | `unknown flag --bogus`, exit 1 |
| `scripts/verify-onchain.sh` | `✘ QUERY FAILED  package not found: gno.land/r/nym-suiteseal001/suiteseal/v0`, exit 2 |

The web app's registry views (seal blocks, votes, requests, leaderboard, dialogs) were checked in
headless Chromium at desktop and mobile widths. They ran against a local mock RPC that served JSON
produced by the realm's own `Render` in a temporary test, and proxied every other query to Onyx.
The fixture timestamps are from 2009. Those screenshots are QA only and show no on-chain data.

## What is NOT verified

- **One independent confirmation so far.** Seal #2 is confirmed by `g1nfv4g7p4lg0ytrunx6j9cx3nx0d4vyqhzrztp9`. The realm only knows
  addresses; that this one belongs to a different person is the author's report
  `[ASSUMPTION: reported by the author]`. Seal #1, the self-seal, still has no confirmation.
- **Gas and deposit.** The first measurement came from registering the namespace: gnokey's
  simulation used 37,286,945 gas, far above the 5,000,000 the runbook suggested, and stopped
  before broadcasting; the account kept its 100 GNOT. Defaults were raised to 500,000,000 gas
  (0.5 GNOT) for the publish and 100,000,000 (0.1 GNOT) per call. After the deployment measured
  83,535,573 for the publish, 8,660,132 for `Seal` and 5,427,038 for `SetHomepage`, they settled at
  200,000,000 and 30,000,000. `Confirm`, `Dispute` and `Request` have not been measured `[UNKNOWN]`.
- **`deploy.sh` against a node.** The preflight, `--estimate`, the broadcasts, the parsing of
  `TX HASH:` and `GAS USED:`, the seal-id lookup and the deployment record all ran on Onyx on
  2026-12-07. The retry of the self-check was added afterwards and has run only on its first
  attempt.
- **Adena signing.** No wallet was available in the headless browser, so `AddEstablish`,
  `GetAccount` and `DoContract` were never called. The code follows the Adena documentation
  `[VERIFIED: https://docs.adena.app/integrations/transactions/sign-and-send-a-transaction.md]`.
- **gnoweb.** https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0 renders the home page, `:seal/1` with its note, hash and a Confirm
  link, the package page (`Sealed`, 25 tests) and the leaderboard with the deployer
  `[VERIFIED: HTTP fetches on 2026-12-07]`.
- **Scheduled scans.** Only the first, manual scan has run. Reuse of stable results by the
  daily schedule has been tested by the selftest, not yet by a second workflow run.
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
- **Scan results are one verifier's view.** They come from this repository's workflow, with gno
  v1.8.0 on GitHub's runners. A failure can come from the package, a dependency or a toolchain
  difference with the chain; the page says so and shows the output tail.
- **Load on the public RPC.** A full scan downloads every package; 12 shards with 3 workers each
  make up to 36 downloads at a time. Later runs reuse stable results and download only new
  packages.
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

Done:
- deploy and self-seal;
- point the realm's homepage at the site;
- run the scan;
- record the narrated video (https://youtu.be/rl5S1zAQs90);
- get the first independent confirmation, of seal #2.

What remains, before the deadline of 2026-12-18 01:00 UTC:

1. **More real confirmations.** Seal #1, the registry's self-seal, has none. Any outside tester
   can follow Part 6e of `docs/TESTER-GUIDE.md`. Each person confirms from **one** address: votes
   from extra addresses of the same person are inflated usage, which the event rules treat as
   grounds for disqualification (`docs/FACTS.md`).
2. **Submit on DoraHacks** with the text and links in `docs/SUBMISSION.md`, after opening each link
   in a private window.
