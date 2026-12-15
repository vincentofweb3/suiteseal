# SuiteSeal

**Verified test seals for packages deployed on Gno.land.**

[![Watch the SuiteSeal demo on YouTube (2:28)](https://img.youtube.com/vi/rl5S1zAQs90/maxresdefault.jpg)](https://youtu.be/rl5S1zAQs90)

▶ **Demo video (2:28):** https://youtu.be/rl5S1zAQs90 · **Live app:** https://suiteseal.vercel.app ·
**Registry on Onyx:** https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0

Every package on Gno.land is published with its test files, and the chain keeps them. Nobody checks
that the deployed code still passes those tests. SuiteSeal does: it downloads a package straight
from the chain, re-runs its tests against those exact bytes, and records the result on Gno.land as
a **seal**. Other people repeat the check and **confirm** the seal, or **dispute** it. Any realm
can import the registry and refuse to depend on code nobody has verified.

A scheduled scanner does the same for **every** package on the testnet and publishes a health
report, so the web app has something to say about any package, sealed or not. Its first run, on
2026-12-07, re-tested all 3,346 packages on Onyx: 1,676 pass, 87 fail, 1,555 have no tests and 28
do not resolve, with 20,631 tests passed `[VERIFIED: https://github.com/vincentofweb3/suiteseal/releases/tag/scan-latest,
workflow run 47775994818]`.

| | |
|---|---|
| Registry realm | `gno.land/r/nym-suiteseal001/suiteseal/v0`: **live on Onyx**, published at block 1,695,002 (`BsAmU3yqLhRRlv5afig/AK9tr9W8MNhOLUrlUSCwNEk=`) and **sealing itself as seal #1** at block 1,695,224 (`4n6qCvbsqo0IfqhvN0uhOxC1TDG/DaBplDZce8DRViw=`) `[VERIFIED: local file attestations/deployment.json; transactions looked up by hash on 2026-12-07]` |
| Seal #1 | the realm's own 25 tests re-run from the chain's copy, source hash `2c4f5ae4d17472f132035745e0767152e8e548461ad272cef6863ca80dfe93ee`: https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0:seal/1 |
| Independent confirmation | Seal #2, `gno.land/p/nt/avl/v0` with 82 tests, was **confirmed by an outside tester** (`g1nfv4g7p4lg0ytrunx6j9cx3nx0d4vyqhzrztp9`) at block 1,875,119. They re-ran the checker on their own machine. `IsConfirmed("gno.land/p/nt/avl/v0", 1)` now returns `true` `[VERIFIED: vm/qrender json/seal/2 and vm/qeval IsConfirmed on 2026-12-15]`: https://suiteseal.vercel.app/seal/2 |
| Demo video | https://youtu.be/rl5S1zAQs90 (2:28, narrated, built from [`video/`](video/)) |
| Live pages | https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0 `[VERIFIED: HTTP 200 and the rendered home page on 2026-12-07]` |
| Web app | **https://suiteseal.vercel.app**, from [`web/`](web/): Next.js 16 on Vercel, every page rendered on request from the chain and the latest scan `[VERIFIED: https://suiteseal.vercel.app on 2026-12-07]` |
| Testnet health | [`tool/scan.py`](tool/scan.py) run daily by [`scan.yml`](.github/workflows/scan.yml); results in the [`scan-latest`](https://github.com/vincentofweb3/suiteseal/releases/tag/scan-latest) release |
| Network | Gno.land testnet Onyx, chain id `onyx-1` `[VERIFIED: gnoconnect meta tags served by https://onyx.testnets.gno.land on 2026-12-06]` |
| Toolchain | gno v1.8.0 release binaries, checksum-verified `[VERIFIED: https://github.com/gnolang/gno/releases/tag/v1.8.0]` |
| Checks | 25 realm tests, checker and scanner selftests, web unit tests, script checks: `./scripts/check.sh`; typecheck and production build of the web app in CI |
| Design docs | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): how the parts fit and what you have to trust; [`docs/IMPLEMENTATION.md`](docs/IMPLEMENTATION.md): the code, the decisions and what the live testnet taught us |
| Help test it | **[`docs/TESTER-GUIDE.md`](docs/TESTER-GUIDE.md)**: install Adena, claim test GNOT, connect, re-run a seal's tests on your own machine and confirm or dispute it on chain |

## Why this matters

- **Test files ship with the code.** `gno.land/p/nt/avl/v0` on Onyx stores `node_test.gno`,
  `tree_test.gno` and three filetests next to its source `[VERIFIED: live vm/qfile query to
  https://rpc.onyx.testnets.gno.land:443 on 2026-12-06]`. Anyone can run them, so nobody has to
  take "tests pass" on trust.
- **A repository is not the deployment.** The code a realm imports is the code on chain, not the
  code in a GitHub repository its author controls. SuiteSeal only ever tests the chain's copy.
- **One seal is a claim, two are evidence.** A confirmation is accepted on chain only when it
  carries the same source hash and test count as the seal, and it must come from a different
  address. Disputes that outweigh confirmations mark the package as disputed.
- **It composes.** `IsConfirmed(pkgPath, n)` is a plain read function, so a realm can check a
  dependency at `init` with no transaction.

## Try it in two minutes

```bash
./scripts/install-gno.sh                                  # gno, gnokey and stdlibs, checksum-verified, into tools/
python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/grc20/v0
```

Real output, from this repository against Onyx `[VERIFIED: local run on 2026-12-06]`:

```text
SuiteSeal · check gno.land/p/nt/grc20/v0
────────────────────────────────────────────────────────────────────────────
  network        onyx-1 · https://rpc.onyx.testnets.gno.land:443
  source         12 files from the chain · 7 test files · 54,419 bytes
  source hash    c758842c3f63bf400ffb9708d607bf43558d7716655b2ca190c94721bea59a88
  toolchain      gno v1.8.0
  tests          ✔ 19 passed  in 29.1s
  registry       registry realm is not deployed on this network yet

  FILE                                      BYTES  SHA-256
  caller_teller_sub_realm_filetest.gno      1,971  2c2403c3ba…ef2594 test
  examples_test.gno                           635  1d82879e44…1b28e3 test
  gnomod.toml                                 111  35358fd5a7…7fa373
  token.gno                                10,801  b4aeec5598…2d4abe
  token_test.gno                            9,804  0d63cf754d…33ae7b test
  …                                                 (12 files in total)

  next step      ✔ SEAL  nobody has sealed this source yet
  in a browser   https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0$help&func=Seal&pkgPath=gno.land%2Fp%2Fnt%2Fgrc20%2Fv0&sourceHash=c758…&testCount=19&fileCount=12&note=
                 opens the prefilled call on gnoweb; sign it with Adena
  with gnokey    gnokey maketx call -pkgpath gno.land/r/nym-suiteseal001/suiteseal/v0 -func Seal -args gno.land/p/nt/grc20/v0 … "$GNO_KEY_NAME"
```

The checker chooses the next step itself. With no seal it plans a **Seal**. When an existing seal
matches your hash and test count it plans a **Confirm**. When it does not match, or your tests
fail, it plans a **Dispute** with the reason filled in.

## Four ways to use it

1. **On gno.land itself.** The registry realm renders its own pages: home, one page per package,
   one per seal, open requests and a verifier leaderboard. Buttons on those pages open gnoweb's
   transaction form, which Adena signs.
2. **In the web app** at https://suiteseal.vercel.app. [`web/`](web/) is a Next.js app that reads the chain on the server
   for every request:
   - `/`: the latest block of the network, a package from the latest scan walked through step by
     step, the testnet's health, the registry and the ways to integrate.
   - `/pkg/<path>`: any deployed package. The server downloads its files, computes the source
     hash and shows which seals match the bytes on chain right now. A button re-computes the
     hash in your own browser, so you do not have to trust the server.
   - `/seal/<id>`: one seal with its history (sealed, confirmed, disputed), the command that
     reproduces it and the three steps to confirm it.
   - `/health`: the latest scan of every package. The path filter updates as you type, the
     columns sort, and `/` focuses the search.
   - `/developers`: an API playground that sends real requests to this deployment and shows
     the status, the time and the highlighted JSON, a badge builder with light and dark previews,
     and the realm's read and write functions.
   - `/badge/<path>`: an SVG badge for a README, for the seal status or the scan result.
   - `/api/pkg/<path>`, `/api/seal/<id>`, `/api/registry`, `/api/requests`, `/api/health`,
     `/api/status` and `/api/account/<address>`: the same data as JSON, open to any origin.
   - **Connect wallet** explains what a wallet is for before asking for one: browsing needs none,
     and Adena, the browser wallet for Gno.land, only signs seals, confirmations, disputes and
     requests `[VERIFIED: https://docs.adena.app/integrations/transactions/sign-and-send-a-transaction.md]`.
     Once connected it shows the address, the GNOT balance and the network, and follows account
     and network switches in Adena
     `[VERIFIED: https://docs.adena.app/integrations/detect-events/detect-an-account-change.md]`.
   - The app watches the registry every 20 seconds while the tab is visible. When a seal,
     confirmation, dispute or request lands on chain, from anyone, the open page re-renders and
     says what changed.

   `make web-install && make serve` runs it on http://127.0.0.1:3000.
3. **In a README.** `[![SuiteSeal](https://suiteseal.vercel.app/badge/gno.land/p/nt/avl/v0)](https://suiteseal.vercel.app/pkg/gno.land/p/nt/avl/v0)`
   shows the live status wherever people decide whether to import a package.
4. **From another realm.**

   ```go
   import suiteseal "gno.land/r/nym-suiteseal001/suiteseal/v0"

   func init() {
       if !suiteseal.IsConfirmed("gno.land/p/nt/avl/v0", 1) {
           panic("avl is not independently verified")
       }
   }
   ```

## How it works

```text
 chain ──vm/qfile──► every file of the package, tests included
                         │
                         ├──► gno test -v ──► N passed
                         │
                         └──► source hash = sha256( for each file, sorted by name:
                                                     "<sha256 of file>  <name>\n" )
                         │
 first verifier ──Seal(pkgPath, sourceHash, toolchain, N, files, note)──► registry realm
 other verifiers ──Confirm(id, sourceHash, toolchain, N, note)──────────► accepted only if hash and N match
                 ──Dispute(id, reason)──────────────────────────────────► disputes > confirmations ⇒ disputed
 anyone ─────────Request(pkgPath, note)─────────────────────────────────► open until the package is confirmed
```

The source hash format `suiteseal-src/1` is implemented twice, in [`tool/suiteseal.py`](tool/suiteseal.py)
and [`web/lib/core.ts`](web/lib/core.ts). Both are tested against the same pinned vectors. On Onyx's
`gno.land/p/nt/avl/v0`, the CLI and the browser both computed
`919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473` `[VERIFIED: local run on 2026-12-06]`.

## Testnet health

[`tool/scan.py`](tool/scan.py) lists every package with `vm/qpaths`, downloads each one from the
chain and runs `gno test` on it, with a time limit and its own gno cache per worker. Results are
`pass`, `fail`, `no_tests`, `error` (the package did not resolve or build) and `timeout`. Deployed
packages cannot change, so a stable result is reused on the next run and only new packages are
tested. The GitHub Action splits the work into 12 shards, merges them and publishes
`latest.json` and `history.json` to the `scan-latest` release, where the web app reads them.

The first full run listed 3,346 packages (900 under `gno.land/p/`, 2,446 under `gno.land/r/`).
Its 12 shards started at 07:57 UTC and the merged scan was finished at 08:01:32 UTC, because most
packages are small and 1,555 have no tests at all `[VERIFIED: https://github.com/vincentofweb3/suiteseal/releases/tag/scan-latest]`.

| Result | Packages |
|---|---|
| pass | 1,676 |
| fail | 87 |
| no tests | 1,555 |
| unresolved (dependencies did not build) | 28 |
| timeout | 0 |

A failure is not always a bug in the code. Some are copies of a package deployed under another
namespace whose tests still expect the original path: `gno.land/p/g1magld5ptgzaktqcexxq0pgq5lmdf0kz6re8hlv/txlink/v0`
fails a string comparison against its own path `[VERIFIED: scan detail in latest.json, 2026-12-07]`.
Every failing row links to the package page, which shows the last lines of the test output.

```bash
python3 tool/scan.py run --prefix gno.land/p/nt/ --jobs 3 --progress --out scan.json
python3 tool/scan.py list --count
```

A scan result is evidence, not a seal. It is produced by this repository's workflow, so it carries
the same trust as any single verifier; seals and confirmations on chain are what other realms can
check.

## The realm API

| Function | Kind | What it does |
|---|---|---|
| `Seal(cur, pkgPath, sourceHash, toolchain, testCount, fileCount, note) int` | transaction | records a seal; the same active source cannot be sealed twice |
| `Confirm(cur, id, sourceHash, toolchain, testCount, note)` | transaction | another address reproduced it; rejected if the hash or the count differs |
| `Dispute(cur, id, reason)` | transaction | another address could not reproduce it |
| `Withdraw(cur, id)` | transaction | the sealer takes a seal back |
| `Request(cur, pkgPath, note)` | transaction | asks verifiers to check a package; closes once it is confirmed |
| `SetHomepage(cur, url)` | transaction | the publisher sets the web app link; the only admin action, it cannot touch seals |
| `Status(pkgPath) string` | read | `unsealed`, `sealed`, `confirmed` or `disputed` |
| `IsSealed(pkgPath) bool`, `IsConfirmed(pkgPath, n) bool` | read | gates for other realms |
| `BestSeal(pkgPath)`, `GetSeal(id)`, `SealIDs(pkgPath)` | read | copies of the stored records |
| `SealCount()`, `PackageCount()`, `OpenRequestCount()`, `ConfirmationCount()`, `DisputeCount()` | read | totals |
| `Render(path)` | gnoweb | `""`, `seals`, `requests`, `verifiers`, `seal/<id>`, `pkg/<pkgpath>` and the JSON views `json`, `json/requests`, `json/seal/<id>`, `json/pkg/<pkgpath>` |

The caller of every transaction is taken from `cur.Previous()`, so another realm cannot act in a
user's name `[VERIFIED: local file tools/gnoroot/gnovm/stdlibs/chain/runtime/unsafe/unsafe.gno]`.
Every input is validated: package paths, 64-character lowercase hex hashes, test counts from 1 to
100000, and printable notes of at most 280 bytes. Text written by users is markdown-escaped before
gnoweb renders it, and JSON is escaped for `<`, `>` and `&`. Tests cover each of these.

## Deploy

```bash
GNO_KEY_NAME=suiteseal-deployer scripts/deploy.sh --dry-run    # prints every gnokey call
GNO_KEY_NAME=suiteseal-deployer scripts/deploy.sh               # publish, re-test from the chain, self-seal
scripts/verify-onchain.sh                                      # no key needed
```

`scripts/deploy.sh` first runs the realm tests and checks the deployer's balance and namespace
permission. It then publishes `realm/`, downloads the published realm back from the chain, and
re-runs its tests there. That result becomes the registry's first seal: **SuiteSeal seals itself**.
The script prints the transaction hashes and the gnoweb links, and writes
`attestations/deployment.json`.

The script reads only a key *name* from `GNO_KEY_NAME`. It refuses to run without one, and it
refuses a value that looks like a mnemonic or a private key. It also refuses a keybase inside the
repository, and it never prints the key name. [`docs/DEPLOY.md`](docs/DEPLOY.md) walks through
funding, registering the `nym-suiteseal001` namespace and hosting the web app. The gas defaults
come from the real deployment: the publish used 83,535,573 gas, `Seal` 8,660,132 and `SetHomepage`
5,427,038 `[VERIFIED: local file attestations/deployment.json]`; `--estimate` simulates the publish
first.

## Limits, stated plainly

- **The chain cannot see a test run.** A seal reports what its sealer's `gno test` printed. The
  registry enforces that confirmations agree on hash and count, and that they come from other
  addresses. Trust grows with independent confirmations; a single seal is only a claim.
- **Sybil confirmations are possible.** One person with several funded addresses can confirm their
  own seal. The leaderboard and the public voter list make that visible, but nothing prevents it.
- **Dependencies resolve the way `gno test` resolves them.** The package under test is always the
  chain's copy. Its imports come from gno's loader, which may prefer a local `GNOROOT` copy
  `[ASSUMPTION]`.
- **Testnets are replaced.** Onyx may be reset, and seals on it would go with it `[ASSUMPTION]`.

## Repository

```text
realm/suiteseal.gno        seals, confirmations, disputes, requests, the read API
realm/render.gno           the gnoweb pages
realm/json.gno             the JSON views used by the CLI and the web app
realm/suiteseal_test.gno   25 realm tests
tool/suiteseal.py          check, status, fetch, digest, selftest; Python standard library only
tool/scan.py               the testnet scanner: run, merge, list, selftest
web/app/                   the Next.js pages, the JSON API, the badges and the share images
web/lib/core.ts            source hash, chain queries and links; shared by server and browser
web/test/                  pinned-vector and badge tests (node --test)
.github/workflows/         check.yml for CI, scan.yml for the daily testnet scan
scripts/install-gno.sh     gno, gnokey and the stdlibs, checksum-verified
scripts/check.sh           every offline check
scripts/deploy.sh          test, publish, re-test from the chain, self-seal; --dry-run, --estimate
scripts/verify-onchain.sh  the registry's view of a package next to the chain's source
docs/DEPLOY.md             the deployment runbook
docs/ARCHITECTURE.md       components, trust model, flows, state, caching, security
docs/IMPLEMENTATION.md     the code module by module, decisions, lessons from the testnet
docs/TESTER-GUIDE.md       step-by-step guide for builders who help test SuiteSeal
docs/SUBMISSION.md         the DoraHacks requirements checklist and form text
docs/brand/                the SuiteSeal logo: PNG (light, dark, transparent) and SVG
docs/DEMO.md               the video shot list
docs/FACTS.md              every external claim with its source
AUDIT.md                   what ran, what did not, and the risks
```

SuiteSeal is an independent community project. It is not run or endorsed by Gno.land.
