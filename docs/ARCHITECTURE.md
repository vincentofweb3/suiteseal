# SuiteSeal architecture

This document explains how SuiteSeal is put together: the parts, where each runs, what each
trusts, and how data moves between them. [`IMPLEMENTATION.md`](IMPLEMENTATION.md) goes one level
down, into the code and the decisions behind it.

## The problem, and the shape of the answer

Every package on Gno.land is published with its test files, and the chain keeps them. Nobody
checks that the code actually deployed still passes those tests. A chain cannot run `gno test`
for you: tests run off chain, on someone's machine.

So SuiteSeal splits the problem in two:

- **What anyone can recompute**, the exact source on chain and its fingerprint, is computed from
  the chain itself, the same way in Python and in the browser.
- **What has to be run off chain**, the test result, is recorded on chain as a signed claim, a
  *seal*, and becomes credible only when other people reproduce it and *confirm* it. The realm
  enforces the rules that make a confirmation mean something.

A scheduled scanner applies the same check to every package on the testnet. The web app then has
evidence to show for any package, sealed or not.

## System context

```text
                         ┌───────────────────────── Gno.land Onyx testnet (onyx-1) ─────────────────────────┐
                         │                                                                                   │
                         │   every deployed package          registry realm                                 │
                         │   (files + test files)            gno.land/r/nym-suiteseal001/suiteseal/v0        │
                         │        ▲  vm/qfile                 seals · votes · requests · verifiers           │
                         │        │  vm/qpaths                Render(): markdown pages + JSON views          │
                         │        │                           IsConfirmed() for other realms                 │
                         └────────┼──────────────────────────────────▲─────────────▲────────────────────────┘
                                  │  RPC (ABCI queries)               │ signed txs  │ vm/qrender
          ┌───────────────────────┼───────────────────────┐           │             │
          │                       │                       │           │             │
 ┌────────┴────────┐   ┌──────────┴──────────┐   ┌────────┴───────────┴─┐   ┌───────┴──────────────┐
 │ checker CLI     │   │ testnet scanner     │   │ browser               │   │ web app (Vercel)      │
 │ tool/suiteseal  │   │ tool/scan.py in     │   │ · Adena wallet signs  │   │ Next.js, renders each │
 │ .py, on a       │   │ GitHub Actions,     │   │ · re-computes the     │◄──┤ page per request from │
 │ verifier's      │   │ 12 shards, daily    │   │   source hash itself  │   │ RPC + scan + realm    │
 │ machine         │   │                     │   └───────────────────────┘   │ JSON API · badges     │
 │ gno test on the │   │ publishes latest    │                               └──────────▲────────────┘
 │ chain's copy    │   │ .json + history     ├──► GitHub release "scan-latest" ─────────┘
 └─────────────────┘   └─────────────────────┘
```

Arrows show who calls whom. Nothing writes to the chain except a person signing a transaction,
with Adena in the browser or `gnokey` in a terminal. The web app holds no keys and no database.

## Components

| Component | Runs on | Reads | Writes | Code |
|---|---|---|---|---|
| Registry realm | Onyx, as `gno.land/r/nym-suiteseal001/suiteseal/v0` | its own state | its own state, on signed calls | [`realm/`](../realm) |
| Checker CLI | a verifier's machine (Linux or macOS, Windows through WSL) | package files and registry state over RPC | nothing; it prints the transaction to sign | [`tool/suiteseal.py`](../tool/suiteseal.py) |
| Testnet scanner | GitHub Actions, 12 parallel shards | package list and files over RPC | `latest.json` and `history.json` on the `scan-latest` release | [`tool/scan.py`](../tool/scan.py), [`scan.yml`](../.github/workflows/scan.yml) |
| Web app | Vercel, project root `web/` | RPC, the realm's JSON views, the scan release | nothing on chain; signing happens in the visitor's Adena | [`web/`](../web) |
| Browser side | the visitor's browser | RPC directly, for the in-browser hash | transactions, signed by Adena | [`web/components/`](../web/components) |
| Toolchain installer | developer machines and CI | gno v1.8.0 release assets and their checksums | `tools/` in the working copy | [`scripts/install-gno.sh`](../scripts/install-gno.sh) |
| Deployment script | the deployer's terminal | realm tests, chain state | publish, self-seal and homepage transactions, signed with the deployer's `gnokey` key | [`scripts/deploy.sh`](../scripts/deploy.sh) |

## Trust model

What a user has to trust, and what they can check for themselves:

| Claim | Who produces it | How you can check it |
|---|---|---|
| "These are the package's files" | the chain, through `vm/qfile` | Ask any Onyx node. The CLI, the scanner, the web server and your browser all read the same query. |
| "The source hash is X" | everyone, independently | Recompute it with `tool/suiteseal.py digest`, or with **Re-check in my browser**, which downloads the files straight from the RPC and hashes them locally. The format is fixed and pinned by test vectors in both languages. |
| "N tests pass on this source" | a sealer, signing a seal | Run `tool/suiteseal.py check --seal <id>` yourself. The realm accepts a confirmation only if your hash **and** count equal the seal's. |
| "This package is confirmed" | the realm's status rule | Read it on chain: `Status()`, `IsConfirmed()` or the realm's gnoweb pages. The web app shows the same state and links to it. |
| "This package passed in the daily scan" | the scanner in GitHub Actions | Scan results are evidence, never seals. Each entry carries the source hash and the output tail, and the workflow runs are public. |

The rules the realm enforces (details in [`IMPLEMENTATION.md`](IMPLEMENTATION.md#the-registry-realm)):

- A sealer cannot confirm or dispute their own seal.
- One vote per address per seal.
- A confirmation must carry the seal's exact source hash and test count. Anything else is
  rejected, and the caller is told to dispute instead.
- When disputes outnumber confirmations, the seal is *disputed*.
- A package's status follows its best-scored active seal.
- Only the sealer can withdraw a seal. A withdrawn seal stays on record and stops counting.

**What the realm cannot know** is whether two addresses belong to one person. Independent
confirmation is a social guarantee, and the project states that limit openly. The tester guide
asks for one confirmation per person, and the audit log lists which addresses belong to the
author ([`AUDIT.md`](../AUDIT.md)).

**Toolchain differences** are recorded, not hidden: every seal and vote stores the toolchain
string, so a dispute caused by a different gno version can be told apart from a broken package.

## Main flows

### 1. Seal, confirm, dispute

```text
verifier A                          chain / registry realm                    verifier B
    │  check --pkgpath P                    │                                     │
    │──── vm/qfile (list, then each file) ──►                                     │
    │◄──────────── files ───────────────────│                                     │
    │  gno mod download (deps from chain)   │                                     │
    │  gno test -v .   → N passed           │                                     │
    │  source hash H                        │                                     │
    │──── vm/qrender json/pkg/P ────────────►  (registry state for P)             │
    │  plan: SEAL                           │                                     │
    │──── Seal(P, H, toolchain, N, files) ──►  seal #k recorded, status sealed    │
    │                                       │                                     │
    │                                       │◄──── check --pkgpath P --seal k ────│
    │                                       │      (same steps, B's own machine)  │
    │                                       │      plan: CONFIRM k, or DISPUTE k  │
    │                                       │◄──── Confirm(k, H, toolchain, N) ───│
    │                                       │  hash = H and count = N ?           │
    │                                       │  yes → status confirmed             │
    │                                       │  no  → rejected: "dispute it instead"
```

The checker prints the next step three ways: a prefilled gnoweb link (the realm's `$help` page,
signed with Adena), a `gnokey maketx call` command, and the web app's Confirm and Dispute buttons,
which build the same call.

### 2. The daily testnet scan

```text
03:17 UTC daily ─► 12 shard jobs                                         publish job
                   │ list every path under gno.land/p/ and gno.land/r/   │ download all shard files
                   │ keep the paths whose sha256 mod 12 = my index       │ merge with the previous scan
                   │ reuse stable results (pass, fail, no tests) when    │ append to history (last 180)
                   │   chain id and toolchain are unchanged              │ upload latest.json and history.json
                   │ test the rest, 3 at a time, 300 s each, 4 h budget  │   to the scan-latest release
                   └─ upload shard-i.json as a build artifact ──────────►┘
```

A manual run can pass `full: true` to re-test everything, or limit the prefixes. The first full
run, on 2026-12-07, re-tested 3,346 packages in under five minutes of wall time
`[VERIFIED: https://github.com/vincentofweb3/suiteseal/actions/runs/47775994818]`.

### 3. Rendering a page

```text
browser ─► Vercel edge ─► Next.js page (rendered per request: await connection())
                             ├─ registry JSON     fetch cache 30 s, tag "registry"
                             ├─ package source    fetch cache 1 h, tag "source"
                             ├─ scan release      fetch cache 10 min + in-memory memo (the file is over 2 MB)
                             └─ block height      fetch cache 4 s
                          ◄─ HTML streamed; loading skeletons show while data arrives
browser ─► every 6 s  /api/status     header block height
        ─► every 20 s /api/registry   if totals or recent seal statuses changed: router.refresh()
```

### 4. Signing from the web app

```text
visitor clicks Confirm ─► dialog checks the inputs (count, toolchain, "I ran the checker" box)
   ─► window.adena.AddEstablish("SuiteSeal") once, then GetAccount
   ─► window.adena.DoContract({ messages: [/vm.m_call Confirm …], commit: true })
        Adena shows its approval window, signs, broadcasts with broadcast_tx_commit,
        and answers only after the block includes the transaction
   ─► success: server action updateTag("registry") ─► the page re-renders with fresh chain state
   ─► failure: the realm's own message ("your test count differs …") inside the dialog
```

### 5. Deployment

```text
scripts/deploy.sh
  key checks: key name only, never a mnemonic; keybase outside the repo; package name matches the path
  1/4 realm tests (gno test ./realm)
  preflight: balance, namespace ownership, realm not yet published
  2/4 addpkg (or --estimate to simulate only)
  3/4 re-run the tests against the chain's copy with the checker (retried while the node catches up)
  4/4 Seal the registry with its own result   ─► seal #1
  SetHomepage(https://suiteseal.vercel.app)
  attestations/deployment.json records every transaction hash, height and gas used
```

The live deployment's four transactions are listed in [`DEPLOY.md`](DEPLOY.md).

## State on chain

The realm keeps four AVL trees and a few counters:

| Tree | Key | Value |
|---|---|---|
| `seals` | the seal id, zero-padded to 10 digits so the tree orders seals by id | `SealRecord`: path, source hash, toolchain, test count, file count, note, sealer, height, time, withdrawn flag, confirmations, disputes |
| `packages` | package path | the ids of its seals |
| `requests` | package path | `RequestRecord`: note, requesters, count, height, time |
| `verifiers` | address | counts of seals, confirmations, disputes, requests, and the last height |

Bounds keep every call's cost predictable: 16 seals per package, 64 votes per seal, 64 recorded
requesters per request, notes of up to 280 printable characters. Seal states are *sealed*,
*confirmed*, *disputed* and *withdrawn*; a package with no active seal is *unsealed*.

The realm emits an event for every write: `SealCreated`, `SealConfirmed`, `SealDisputed`,
`SealWithdrawn`, `SealRequested` and `HomepageSet`. `gnokey` prints them after a transaction,
for example `SealCreated` with `id 1` at deployment `[VERIFIED: gnokey output pasted by the user
on 2026-12-07]`.

## Interfaces

| Interface | For | Where |
|---|---|---|
| Realm writes: `Seal`, `Confirm`, `Dispute`, `Withdraw`, `Request`, `SetHomepage` | verifiers, the admin | [`realm/suiteseal.gno`](../realm/suiteseal.gno) |
| Realm reads: `Status`, `IsSealed`, `IsConfirmed`, `BestSeal`, `GetSeal`, `SealIDs` and counters | other realms, at no transaction cost | same file |
| `Render` pages: home, `seals`, `requests`, `verifiers`, `seal/<id>`, `pkg/<path>` | people on gnoweb | [`realm/render.gno`](../realm/render.gno) |
| `Render` JSON: `json`, `json/requests`, `json/seal/<id>`, `json/pkg/<path>` | the CLI and the web app | [`realm/json.gno`](../realm/json.gno) |
| Web pages: `/`, `/pkg/<path>`, `/seal/<id>`, `/health`, `/developers` | people | [`web/app/`](../web/app) |
| JSON API: `/api/pkg`, `/api/seal`, `/api/registry`, `/api/requests`, `/api/health`, `/api/status`, `/api/account` | programs, with CORS open to every origin | [`web/app/api/`](../web/app/api) |
| Badges `/badge/<path>` and share images `/og/<path>` | READMEs and social cards | [`web/app/badge/`](../web/app/badge), [`web/app/og/`](../web/app/og) |
| CLI: `check`, `status`, `fetch`, `digest`, `selftest` | verifiers | [`tool/suiteseal.py`](../tool/suiteseal.py) |
| Scanner: `run`, `merge`, `list`, `selftest` | CI | [`tool/scan.py`](../tool/scan.py) |

## Freshness and caching

| Data | Where cached | How long | Invalidated by |
|---|---|---|---|
| Registry JSON (summary, package, seal) | Next.js fetch cache | 30 s | `updateTag("registry")` after a signed transaction |
| Package source and hash | Next.js fetch cache | 1 h | time; a package path's code is immutable on chain |
| Scan document | fetch cache, plus a per-instance memo because Next.js refuses to cache items over 2 MB | 10 min | the next daily scan |
| Block height | fetch cache | 4 s | time |
| JSON API responses | Vercel edge (`s-maxage`) | 60 s by default, 4 s for status, 5 min for health | stale-while-revalidate |
| Badges | Vercel edge | 5 min for the seal status, 10 min for the scan result | stale-while-revalidate |
| Share images | Vercel edge | 1 h | stale-while-revalidate |

Next.js 16 makes `fetch` uncached unless it opts in, and `updateTag` expires a tag at once, so
the next read waits for fresh data `[VERIFIED: local file
web/node_modules/next/dist/docs/app/api-reference/functions/updateTag.md]`.

## Security boundaries

- **Keys.** No key, mnemonic or wallet file lives in the repository. `deploy.sh` reads only a key
  *name*, refuses anything that looks like a mnemonic or a private key, and refuses a keybase
  inside the repository. Visitors sign in their own Adena wallet; the server never sees a key.
- **Input from the chain.** File names returned by `vm/qfile` are checked before anything is
  written to disk: no separators, no `.` or `..`, no NUL bytes. Package paths follow the same rule
  in the realm, the CLI and the web app: a domain, then `p` or `r`, then lowercase segments.
- **Input to the realm.** Every argument is validated, and every failure is a panic with a
  readable `suiteseal:` message. That includes lengths, printable characters, the 64-character
  lowercase hex hash and https-only homepages.
- **Web.** No secrets on the server, no cookies, no analytics. The only browser storage is
  whether the visitor chose to stay connected. Responses carry `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options: DENY` and a restrictive `Permissions-Policy`.
- **Supply chain.** The gno toolchain is a pinned release, and every asset is checked against
  its published sha256 before use. The web app depends only on `next`, `react` and `react-dom`;
  the Python tools use the standard library only.

## Deployment topology

| Piece | Where | Identity |
|---|---|---|
| Registry realm | Onyx testnet `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443` | `gno.land/r/nym-suiteseal001/suiteseal/v0`, in the namespace `nym-suiteseal001` registered by the deployer |
| Web app | Vercel, project root `web/` | https://suiteseal.vercel.app; the footer shows the commit it was built from |
| Source, CI, scan data | GitHub | https://github.com/vincentofweb3/suiteseal; `check.yml` on every push, `scan.yml` daily, the `scan-latest` release |

## Known limits

The honest list lives in [`AUDIT.md`](../AUDIT.md) under *What is NOT verified*. In short:
independence of addresses is social, not enforced; test counts are reported, not executed on
chain; gas for `Confirm`, `Dispute` and `Request` has not been measured; and the testnet itself
can be reset.
