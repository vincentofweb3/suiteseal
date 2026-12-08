# SuiteSeal implementation

This document walks through the code module by module. It records the decisions behind it, and
the problems found on the live testnet that changed it. Start with
[`ARCHITECTURE.md`](ARCHITECTURE.md) for the big picture.

| Part | Language | Size | Tests |
|---|---|---|---|
| Registry realm, [`realm/`](../realm) | Gno | about 1,330 lines across `suiteseal.gno`, `render.gno` and `json.gno` | 25 realm tests in `suiteseal_test.gno` |
| Checker, [`tool/suiteseal.py`](../tool/suiteseal.py) | Python, standard library only | about 920 lines | `selftest` |
| Scanner, [`tool/scan.py`](../tool/scan.py) | Python, standard library only | about 460 lines | `selftest` |
| Web app, [`web/`](../web) | TypeScript, Next.js 16.5, React 19.3 | pages, API routes, 31 components | 18 unit tests with `node --test`; 17 run, 1 optional check needs a local digest directory |
| Scripts, [`scripts/`](../scripts) | Bash | install, check, deploy, verify | `check.sh` runs them dry |

---

## The source hash

Everything rests on one definition, the format `suiteseal-src/1`:

```text
source hash = sha256( for each file of the package, sorted by name:
                        "<sha256 of the file, lowercase hex>  <file name>\n" )
```

Test files are included, because they are part of what is being vouched for.

- **Why this shape.** It is the format of `sha256sum` output, so anyone can reproduce it with
  standard tools. Sorting removes any dependence on the order the node lists files in. And a
  per-file listing (`digest --listing`) shows *which* file changed when two hashes differ.
- **Two implementations, one truth.** The hash exists in Python
  ([`source_hash`](../tool/suiteseal.py)) and in TypeScript
  ([`sourceHash` in `web/lib/core.ts`](../web/lib/core.ts)). The TypeScript one runs both on the
  server and in the browser for **Re-check in my browser**. Both are tested against the same
  pinned vectors: one empty file
  (`f12c9c54…a5d4f4`) and a three-file package (`eebe8801…54e416`). A change to either side
  breaks a test.
- **Cross-checked live.** On `gno.land/p/nt/avl/v0`, the CLI and the browser both produced
  `919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473`
  `[VERIFIED: local runs on 2026-12-06 and 2026-12-08]`.

## The registry realm

Files: [`suiteseal.gno`](../realm/suiteseal.gno) holds the state and the rules,
[`render.gno`](../realm/render.gno) the gnoweb pages, and [`json.gno`](../realm/json.gno) the JSON
views.

### State

Four `avl.Tree`s, from `gno.land/p/nt/avl/v0`, plus counters:

- `seals`: keyed by the seal id zero-padded to 10 digits (`sealKey`), so iterating the tree
  visits seals in id order and the newest are at the end.
- `packages`: package path → `packageIndex{IDs}`, the seals of one package.
- `requests`: package path → `RequestRecord`.
- `verifiers`: address → `Verifier`, the counts behind the leaderboard.
- `nextSealID`, `confirmationCount`, `disputeCount`, `closedRequests`, plus `admin`, `homepage`
  and `realmPath`. `init` sets the last two from `cur.PkgPath()` and the deployer's address.

### Rules, function by function

| Function | Checks, in order | Effect |
|---|---|---|
| `Seal` | path, hash, toolchain, count, file count, note; no *active* seal of this package has the same hash; under 16 seals | new `SealRecord`; sealer's count +1; event `SealCreated` |
| `Confirm` | hash, toolchain, count, note; the seal exists and is not withdrawn; the caller is not the sealer, has not voted, and the seal has under 64 votes; **hash equals the seal's**; **count equals the seal's** | adds a vote; closes the package's request if the package is now confirmed; event `SealConfirmed` |
| `Dispute` | a reason of 1 to 280 printable characters; the same voter checks | adds a dispute; event `SealDisputed` |
| `Withdraw` | the caller is the sealer | marks it withdrawn, which is idempotent; event `SealWithdrawn` |
| `Request` | path, note; the package is not already confirmed; the caller has not requested it already | creates or extends the request; event `SealRequested` |
| `SetHomepage` | the caller is the admin; an https URL of at most 200 characters | sets the link shown on the realm's pages |

**Status.** `status()` on a seal is *withdrawn* if withdrawn, *disputed* if disputes outnumber
confirmations, *confirmed* with at least one confirmation, and *sealed* otherwise. A package's
status is that of its **best seal**: the active seal with the highest score, where score is
confirmations minus disputes. Earlier seals win ties. `IsConfirmed(path, n)` asks for a best seal
that is not disputed and has at least *n* confirmations. It is the call another realm imports to
refuse unverified dependencies.

**Errors are plain strings.** Every failure panics with a constant such as
`"suiteseal: your test count differs from the seal, dispute it instead"`. Gno does not support a
type assertion to an interface type, so error values would be awkward for callers; a string also
reaches the user unchanged through gnokey, Adena and the web app.

**Bounds** (`MaxSealsPerPackage = 16`, `MaxVotesPerSeal = 64`, `MaxRequesters = 64`,
`MaxNoteLength = 280`, and so on) cap the gas and storage any single call can consume.

One deliberate simplification: a withdrawn seal keeps counting in its sealer's leaderboard
total. The leaderboard counts activity, not standing.

### Pages and JSON

`Render(path)` switches on the route: home, `seals`, `requests`, `verifiers`, `seal/<id>`,
`pkg/<path>`, and four JSON routes under `json/`. Action buttons on the pages are links to the
realm's own gnoweb `$help` page with the function and arguments prefilled (`txLink`), so a visitor
can act with nothing but gnoweb and Adena. The JSON views are written by hand with a small
escaper (`jsonString`, `unicodeEscape`). They are the contract the CLI and the web app read, and
the web app's types in [`core.ts`](../web/lib/core.ts) mirror them.

### Tests

The 25 tests follow the conventions in [`AGENTS.md`](../AGENTS.md):
- they are written as `func TestName(cur realm, t *testing.T)`;
- they call crossing functions through `cross(cur)`;
- they switch users with `testing.SetRealm(testing.NewUserRealm(addr))` inline, right before the
  call;
- they catch expected panics with the builtin `revive`, wrapped in `expectAbort`.

They cover the happy paths, the rejections (invalid input, re-sealing the same source, the
sealer voting, double votes, mismatched results, withdrawing someone else's seal, non-admin
homepage changes), the status and best-seal rules, request closing, the verifier ranking, and the
rendered pages and JSON, including escaping. `gno fmt -diff ./realm` must be clean.

### The module path

The realm lives at `gno.land/r/nym-suiteseal001/suiteseal/v0`. Two rules shaped that:
- Onyx enforces namespaces, so the path needs a registered name: `nym-suiteseal001`, registered at
  block 1,692,361.
- Onyx's VM requires the package name (`suiteseal`) to match the last path element before a `/vN`
  suffix `[VERIFIED: simulated publish on onyx-1, 2026-12-07]`. Local gno v1.8.0 does not check
  this. `deploy.sh` now checks it offline, and `check.sh` asserts that it rejects the old path.

---

## The checker: `tool/suiteseal.py`

Python standard library only, so a verifier needs nothing beyond `python3` and the gno toolchain
that `install-gno.sh` puts in `tools/bin`. The checker finds `tools/bin/gno` by itself.

### `check`, step by step

1. **Fetch.** `vm/qfile` with the package path returns the file names. Each file is then fetched
   with `vm/qfile <path>/<name>`. Names are rejected if they contain a separator, are `.` or
   `..`, or contain a NUL byte (`is_safe_filename`), because they become file names on disk.
2. **Hash.** `source_hash(files)`.
3. **Dependencies.** `gno mod download -remote-overrides <domain>=<rpc>` pulls the package's
   imports from the same chain, never from GitHub.
4. **Test.** `gno test -v .` in a temporary directory, with `GNOHOME` set to a reused cache under
   `~/.cache/suiteseal/gnohome`, so dependencies download once. Passed and failed tests come from
   the `--- PASS:` and `--- FAIL:` lines. A run times out after 30 minutes. The result records its
   *stage* (dependencies, test or timeout), so a missing dependency isn't mistaken for a failing
   test.
5. **Registry.** `vm/qrender json/pkg/<path>` reads every seal of the package.
6. **Plan** (`plan_action`):

| Your run | Registry | Plan |
|---|---|---|
| tests failed | a seal exists | **DISPUTE** it, with the failing test names as the reason |
| tests failed | nothing | nothing to do |
| green | no active seal | **SEAL** with your hash, count and file count |
| green | best seal, same hash, same count | **CONFIRM** it |
| green | same hash, different count | **DISPUTE**: "test count differs: N passed here, seal #k claims M" |
| green | different hash | **DISPUTE**: the chain serves a different source than the seal |

   `--seal <id>` targets a specific seal instead of the best one. A withdrawn or foreign seal id
   is refused with an explanation.
7. **Output.** The plan, plus three ways to carry it out: a prefilled gnoweb link, a `gnokey
   maketx call` command, and, in the web app, the matching button. `--json` prints a
   machine-readable report; `deploy.sh` uses it for the self-seal.

The other commands: `status` (`--verify-source` re-hashes the chain's copy and compares it with
each seal), `fetch`, `digest` (`--listing` prints the per-file lines that are hashed) and
`selftest`.

A real catch: seal #3 was signed with 82 tests for a realm whose chain copy passes 24. The
checker planned `DISPUTE seal #3: test count differs: 24 passed here, seal #3 claims 82`. The
sealer withdrew it ([`AUDIT.md`](../AUDIT.md)).

## The scanner: `tool/scan.py` and `scan.yml`

- **Listing.** `vm/qpaths?limit=10000` under `gno.land/p/` and `gno.land/r/`. On 2026-12-07 that
  returned 900 packages and 2,446 realms `[VERIFIED: the first scan]`.
- **Sharding.** A path belongs to shard `sha256(path)[:8] mod N`. That is stable, roughly even,
  and needs no coordination, so the 12 matrix jobs split the work without talking to each other.
- **Per package.** The checker's own `fetch_package` and `run_gno_tests` run, and the result is
  classified as `pass`, `fail`, `no_tests` (exit 0 and no test lines), `error` (dependencies did
  not resolve) or `timeout`. Each entry keeps the source hash, the file counts, the passed count,
  up to 20 failing test names and a cleaned 14-line tail of the output, so a failure can be read
  without re-running it.
- **Reuse.** A previous result is reused when it was `pass`, `fail` or `no_tests`, and the chain
  id and toolchain are unchanged. A daily run therefore tests only new or unresolved packages.
  `--full` ignores the previous scan.
- **Budget.** Each shard runs 3 packages at a time, each with its own gno cache, so parallel
  downloads don't collide. It gives a package 300 seconds and stops *starting* packages after 4
  hours. What it didn't reach is listed as `unfinished` and counted as `pending`.
- **Merge and publish.** The publish job merges the shard files with the previous scan, appends a
  summary to the history (kept to 180 entries) and uploads `latest.json` and `history.json` to
  the `scan-latest` release. No database or server is needed: the release *is* the storage, and
  it is public.

## The web app: `web/`

### Stack and rendering

The app uses Next.js 16.5 with the App Router, React 19.3 and TypeScript 5.9. Its only runtime
dependencies are `next`, `react` and `react-dom`.

Every page calls `await connection()` first, so it renders on each request. Freshness then comes
from per-fetch caches rather than route-level revalidation. That combination gives
dynamic pages that still avoid hammering the RPC. The bundled docs were the reference for
Next.js 16 behaviour: `params` is a Promise, `fetch` is uncached unless it opts in, and
`revalidateTag` takes a profile `[VERIFIED: local files under web/node_modules/next/dist/docs/]`.

### Library modules (`web/lib/`)

| Module | Role |
|---|---|
| `core.ts` | Pure and shared by server and browser: the source hash, ABCI query and decode, file fetching with a concurrency of 6, gnoweb and tx links, input normalisation, the realm's JSON types, the health query, sorting and page window, wallet response helpers and formatting. Everything testable lives here, and `web/test/core.test.ts` pins it. |
| `chain.ts` | Server reads, wrapped in React `cache` and returning `Loaded<T>`, either `ok` or `missing` or an error: `getSummary`, `getRequests`, `getPackageState`, `getSeal` and `getSource`. The registry is cached 30 s with tag `registry`; sources 1 h with tag `source`. |
| `scan.ts` | Downloads the scan release (fetch cache 10 min) and memoises it per server instance for 10 minutes, because Next.js will not store items over 2 MB in its data cache. It also indexes entries by path. |
| `live.ts` | The block height, with a 4 s cache and a 3 s timeout. |
| `badge.ts` | Shields-style SVG badges, with text width estimated per character. |
| `config.ts` | Network, registry, gas defaults and the site URL (from `NEXT_PUBLIC_SITE_URL`, else Vercel's production URL). |
| `api.ts` | One JSON response helper: CORS `*` and `s-maxage` with stale-while-revalidate. |

### Pages

- **`/`.** A hero reel replays four packages from the latest scan step by step. Below it:
  totals that count up, the health bar, the most-tested and failing lists, the registry tables, a
  terminal replay of the checker on `avl/v0`, the integration snippets and a closing search.
- **`/pkg/<path>`.** The files on chain and the source hash, with **Re-check in my browser**; the
  registry's seals; the scan result; badges; and the actions.
- **`/seal/<id>`.** The seal, its history timeline (sealed, then each vote, then the outcome),
  the three steps to confirm it, and share links.
- **`/health`.** The scan, filtered as you type: the URL updates through `router.replace` inside
  a transition, so results stay server-rendered. It also has sortable columns, numbered pages and
  `/` to focus the search.
- **`/developers`.** An API playground that sends real requests, shows the status, time and size,
  and highlights the JSON. A badge builder with light and dark previews, the realm's read and
  write functions, and the CLI, with an in-page navigation that follows the scroll.
- Every route has a `loading.tsx` skeleton, so navigation shows a page shape at once while chain
  data streams in.

### Client components that make it live

| Component | What it does |
|---|---|
| `Providers` | Wallet state, the Adena integration, and toasts shown in the top layer (a `popover`), so they appear above open dialogs. |
| `ConnectButton` | **Connect wallet**: connects straight away when Adena is present, and otherwise explains what a wallet is for. Once connected, a menu shows the address, balance and network, plus Disconnect. |
| `Actions`, `SealActions` | The Seal, Confirm, Dispute, Withdraw and Request dialogs. A sealer sees Withdraw instead of Confirm and Dispute. |
| `RegistryWatcher` | Polls `/api/registry` every 20 s while the tab is visible and refreshes the page when totals or recent seal statuses change, with a toast saying what changed. |
| `LivePill` | The header's block height, polled every 6 s. |
| `VerifyInBrowser` | Downloads a package from the RPC in the browser and hashes it locally. |
| `SpotlightReel`, `CheckReplay`, `CountUp`, `TimeAgo` | The landing animations and ticking relative times. All honour `prefers-reduced-motion`. |
| `HealthExplorer`, `ApiPlayground`, `BadgeBuilder`, `DocsNav` | The interactive tools described above. |

### Signing with Adena

The integration was written against the docs and then checked against the extension's code,
version 1.23.1, after real use showed gaps `[VERIFIED: local files inject.js and
assets/*.js of the extension downloaded on 2026-12-08]`.

- **Detection.** Adena injects `window.adena` from a large script *after* the page loads. The
  provider polls for 10 seconds and checks again on every click.
- **Connect.** `AddEstablish("SuiteSeal")` opens Adena's approval window, then `GetAccount`
  returns the address, the chain id and the `coins` for the balance. The connection is remembered
  in `localStorage` (`suiteseal.wallet`). `On("changedAccount")` and `On("changedNetwork")` keep
  the header in sync.
- **Responses are read by type, not by code.** `ALREADY_CONNECTED` shares code 4001 with
  `UNADDED_NETWORK` and `TRANSACTION_FAILED`. `walletAccepted` and `walletProblem` in `core.ts`
  turn every response into a decision or a plain sentence, and they are unit-tested.
- **Transactions.** `DoContract` sends one `/vm.m_call` message with `caller`, `send`,
  `pkg_path`, `func` and `args`, the gas defaults, and `commit: true`. Without `commit`, Adena
  broadcasts with `broadcast_tx_sync`, which returns before the block. The page would then
  refresh too early, and a call the realm rejects inside the block would look like a success.
  With it, Adena waits for the block and returns the realm's error, which the dialog shows.
- **After success.** The server action `refreshRegistry` calls `updateTag("registry")`, the page
  re-renders with fresh chain state, and the balance refreshes.
- **Guard against wrong numbers.** The Seal dialog fills in the latest scan's count for the same
  source hash and warns when the typed count differs. Seal and Confirm sign only after the
  sealer ticks "I ran the checker on this exact source and it printed N".

### Styling

There is one stylesheet, [`globals.css`](../web/app/globals.css), with colour tokens in `:root`, a
dark palette under `prefers-color-scheme: dark`, and a global `prefers-reduced-motion` rule.
Visitors can override the OS. The header's sun/moon button and the footer's System, Light and
Dark selector set `data-theme` on `<html>`, which beats the media query, and the choice is saved
under `suiteseal.theme`. A small inline script in `<head>` applies the saved choice before the
first paint, so there is no flash. Where the browser supports view transitions, the new theme
spreads out as a circle from the button. It
has no CSS framework. Every page was checked for horizontal overflow at 390 px. That uncovered a
recurring cause: grids whose implicit tracks grow with long code lines. The fix is
`grid-template-columns: minmax(0, 1fr)` on those containers.

---

## Scripts and CI

| Script | What it guarantees |
|---|---|
| `install-gno.sh` | gno v1.8.0 for Linux or macOS on amd64 or arm64. Every release asset is checked against the release's `CHECKSUMS.txt`, and the stdlib source against a pinned sha256. It installs into `tools/` only. |
| `check.sh` | realm tests, `gno fmt -diff`, both Python selftests, the web unit tests and the script checks. This includes a dry run of `deploy.sh`, and the assertion that it rejects a path whose last element differs from the package name. |
| `deploy.sh` | The deployment flow in [`ARCHITECTURE.md`](ARCHITECTURE.md#5-deployment), with `--dry-run`, `--estimate`, `--skip-publish` and `--skip-seal`. It refuses a key name that looks like a mnemonic or a private key, and a keybase inside the repository. The self-check is retried up to 4 times, 10 s apart, while the node catches up, and stops at once if the tests themselves fail. |
| `verify-onchain.sh` | Shows the registry's view of a package next to the chain's current source, with no key needed. Exit 0 means sealed and matching. |
| `check.yml` | `check.sh` on every push, plus `npm ci`, the tests, the typecheck and a production build of the web app. |
| `scan.yml` | The daily scan described above. |

## Testing strategy

| Layer | How it is tested |
|---|---|
| Realm rules | 25 Gno tests, including every rejection path |
| Hash format | the same pinned vectors in Python and TypeScript, plus a live cross-check on `avl/v0` |
| CLI and scanner | offline `selftest` suites: plan logic, parsing, sharding, reuse and merge |
| Web logic | 18 unit tests on `core.ts` and the badges, 17 of which run without a local digest directory: wallet responses, health queries, page windows, time helpers |
| Web UI | headless Chromium against a local production build and the live site, at 1440 px and 390 px, in light and dark mode. It covers page errors, overflow, the live filter, the playground, the badge builder and every wallet path through a stand-in `window.adena` that returns Adena's real response shapes. |
| Live chain | deployment and self-seal by `deploy.sh`, `verify-onchain.sh`, transactions looked up by hash, and the author's own Adena seals and withdrawal |

Running the real Adena extension inside this environment's browser was not permitted. The real
connection was confirmed by the author in Brave instead ([`AUDIT.md`](../AUDIT.md)).

## Decisions and trade-offs

| Decision | Why | Cost |
|---|---|---|
| Test results are signed claims checked by other people, not computed on chain | `gno test` runs off chain; the realm cannot execute a package's tests | Credibility depends on independent verifiers, and the realm cannot detect one person behind two addresses |
| A confirmation must match the seal's hash **and** count exactly | A confirmation then means "I reproduced exactly this", with no partial matches to interpret | A legitimate toolchain difference shows up as a dispute, which is why the toolchain is recorded |
| The status follows the best-scored active seal | A package can be re-sealed after a fix without erasing history | A package's status can change as votes arrive, so readers should check `IsConfirmed`, not one seal |
| The scan is published as a release asset | Free, public, versioned by the workflow, with no server or database to run | Updates daily, not live; the file is over 2 MB, hence the memo |
| Pages render per request, with per-fetch caches | Live data on every page without an RPC storm | About 30 seconds of staleness for registry data, closed by `updateTag` after your own transactions |
| No backend keys, no database, no accounts | Nothing to leak and nothing to trust on the server | Every write needs the user's wallet or `gnokey` |
| Python standard library only | A verifier installs nothing beyond Python and gno | More code by hand, for example the ABCI client |
| Plain-string panics in the realm | Gno lacks interface type assertions, and the message reaches the user unchanged | Callers compare strings |

## Lessons from the live testnet

Each of these was found by running against Onyx. Each changed the code, and each is recorded in
[`AUDIT.md`](../AUDIT.md):

1. **Gas.** The first `Register` needed 37,286,945 gas against a 5,000,000 default. The defaults
   were raised, then lowered to measured values: the publish used 83.5M, `Seal` 8.7M and
   `SetHomepage` 5.4M, so the defaults are now 200M and 30M.
2. **Package name rule.** The first publish simulation failed because the path ended in the
   namespace. The realm moved under `…/suiteseal/v0`, and `deploy.sh` now checks the rule
   offline.
3. **Node catch-up.** The self-check ran seconds after the publish, before the node served the
   new realm. `deploy.sh` retries it now.
4. **Late wallet injection.** The site gave up on Adena after 2 seconds. Detection now lasts 10
   seconds and re-runs on every click.
5. **Hidden errors.** Toasts sat behind modal dialogs. Errors now show inside the dialogs, and
   toasts use the top layer.
6. **Code 4001.** It means three different things in Adena's responses. Responses are now read by
   type.
7. **Sync broadcast.** The site refreshed before the block, so a withdrawal looked like it had
   failed. Signing now sends `commit: true`.
8. **A wrong count.** Seal #3 claimed 82 tests instead of 24. The checker flagged it, the sealer
   withdrew it, and the Seal dialog now cross-checks the scan and asks for an explicit
   attestation.
9. **Data cache limit.** The 2 MB scan document cannot use Next.js's data cache, hence the
   in-memory memo.
