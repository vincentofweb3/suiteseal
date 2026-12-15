# Facts

Every external claim this project relies on, with its source. Paths under `tools/gnoroot/` come
from the gno v1.8.0 source tarball that `scripts/install-gno.sh` downloads and checks against a
pinned sha256. GitHub links point at the same v1.8.0 tag. Live queries were made against Onyx on
the date given, and their results can change.

## Verified

### Toolchain

- gno v1.8.0 ships `gno_*`, `gnokey_*`, `gnodev_*`, `gnoland_*` and `gnoweb_*` binaries with a
  `CHECKSUMS.txt` `[VERIFIED: https://github.com/gnolang/gno/releases/tag/v1.8.0]`.
- `gno_linux_amd64` and `gnokey_linux_amd64` matched `CHECKSUMS.txt` in this environment, and
  `gno version` prints `gno version: v1.8.0` `[VERIFIED: local run of scripts/install-gno.sh, 2026-11-30]`.
- The v1.8.0 source tarball from codeload had sha256
  `8c02780c3978303bb52c01bd93e0f4f112c990eb73a07de688a9ed0403a81b74`, which
  `scripts/install-gno.sh` pins `[VERIFIED: local download, 2026-11-30]`.
- The release `gno` binary resolves stdlibs from `GNOROOT`. Without it, `gno test` fails with
  `package encoding/hex is not in std` `[VERIFIED: local run, 2026-11-30]`.
- `gno mod download` accepts `-remote-overrides gno.land=<rpc>`, which fetches imports from a
  chain `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gnovm/cmd/gno/mod.go]`.
- gnokey reads its keybase home from `GNOHOME`, then `GNO_HOME`, then the user config directory
  plus `gno` `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gnovm/pkg/gnoenv/gnohome.go]`.
- Packages are published with `gnokey maketx addpkg -pkgpath -pkgdir -gas-wanted -gas-fee
  [-max-deposit]`; v1.8.0 has no `gno publish`
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/keyscli/addpkg.go]`.
- `gnokey maketx call` takes one `-args` flag per argument
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/keyscli/call.go]`.
- gnokey flags include `-simulate test|skip|only`, `-chainid` and `-remote`
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/tm2/pkg/crypto/keys/client/maketx.go]`.
- A successful gnokey transaction prints `OK!`, `GAS WANTED`, `GAS USED`, `HEIGHT`, `EVENTS`,
  `INFO` and `TX HASH` in base64
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/keyscli/root.go]`.

### The chain

- Onyx, chain id `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`, is the current testnet
  `[VERIFIED: https://raw.githubusercontent.com/gnolang/gno/master/docs/resources/gnoland-networks.md]`.
  Its gnoweb pages carry `gnoconnect:rpc` and `gnoconnect:chainid` meta tags with those values
  `[VERIFIED: live fetch of https://onyx.testnets.gno.land, 2026-12-06]`
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/gnoweb/components/layouts/head.html]`.
- The RPC answers a browser preflight with `access-control-allow-origin: *`, so the web app can
  query it directly `[VERIFIED: live CORS preflight, 2026-12-06]`.
- `gnokey query auth/gasprice` returned `{"gas": "1000", "price": "1ugnot"}`
  `[VERIFIED: live query, 2026-11-30]`.
- `params/vm:p:storage_price` is `100ugnot` per byte and `params/vm:p:default_deposit` is
  `100000000ugnot` `[VERIFIED: live gnokey query, 2026-12-06]`.
- `vm/qstorage` reported 4594 bytes and a 459400ugnot deposit for `gno.land/p/nt/avl/v0`, and
  30531 bytes for `gno.land/r/gnoland/blog` `[VERIFIED: live gnokey query, 2026-12-06]`.
- Published packages keep their test files: `vm/qfile` on `gno.land/p/nt/avl/v0` lists
  `node_test.gno`, `tree_test.gno` and three `z_*_filetest.gno` files. Re-running them from the
  chain copy gave 82 passes, and `gno.land/p/nt/grc20/v0` gave 19
  `[VERIFIED: local runs of tool/suiteseal.py check, 2026-12-06]`.
- Namespace enforcement is on: `gno.land/r/sys/names.IsEnabled()` returns `true`
  `[VERIFIED: live query, 2026-11-30]`. A key may publish under its own address, or under a name
  `r/sys/users` maps to it
  `[VERIFIED: local file tools/gnoroot/examples/gno.land/r/sys/names/verifier.gno]`.
- Self-service names must match `nym-<5 to 13 lowercase letters><3 digits>` and cost 0ugnot
  `[VERIFIED: live render of gno.land/r/sys/namereg/v0, 2026-11-30]`. `nym-suiteseal001` was
  free and registration was not paused `[VERIFIED: live queries, 2026-12-06]`.
- `gno.land/r/nym-suiteseal001/suiteseal/v0` does not exist on Onyx: the query answers
  `package not found` `[VERIFIED: scripts/verify-onchain.sh, 2026-12-06]`.
- JSON-RPC `abci_query` returns its result base64-encoded in `result.response.ResponseBase.Data`;
  failures carry `ResponseBase.Error` and a `Log` `[VERIFIED: live queries, 2026-11-30]`.
- The per-query gas budget defaults to 3,000,000,000
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/sdk/vm/keeper.go]`.
- Every stored byte locks a storage deposit, and `-simulate only` estimates gas without
  broadcasting `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/docs/resources/gas-fees.md]`.

### Packages on the chain and the scanner

- `vm/qpaths` lists deployed paths by prefix and accepts `limit` up to 10000. On 2026-12-07 it
  returned 900 paths under `gno.land/p/` and 2,442 under `gno.land/r/` `[VERIFIED: live vm/qpaths
  query to https://rpc.onyx.testnets.gno.land:443 on 2026-12-07]`.
- The first `Testnet scan` workflow run re-tested 3,346 packages from `onyx-1` with gno v1.8.0
  in 12 shards: 1,676 pass, 87 fail, 1,555 have no tests, 28 do not resolve, 0 time out, and
  20,631 tests passed. The merged scan was finished at 08:01:32 UTC, about 5 minutes after the
  shards started `[VERIFIED: https://github.com/vincentofweb3/suiteseal/releases/tag/scan-latest,
  workflow run 47775994818]`.
- At least one failure comes from a copied package whose tests expect its original path:
  `gno.land/p/g1magld5ptgzaktqcexxq0pgq5lmdf0kz6re8hlv/txlink/v0` `[VERIFIED: scan detail in
  latest.json, 2026-12-07]`.
- `tool/scan.py run --prefix gno.land/p/nt/` re-tested 31 packages from `onyx-1` with gno v1.8.0:
  28 pass, 2 have no tests, 1 timed out (`gno.land/p/nt/bptree/v0`), 780 tests passed. Single
  packages took from 2 to 55 seconds `[VERIFIED: local run on 2026-12-07]`.
- The RPC's JSON-RPC GET form, `/abci_query?path="vm/qfile"&data=0x<hex>`, answers with
  `Access-Control-Allow-Origin: *`, which lets the browser re-compute a source hash itself
  `[VERIFIED: live request from the web app's in-browser check on 2026-12-07]`.

### Next.js

- The web app pins Next.js 16.5.0 and React 19.3.1 (`web/package.json`). In this version
  `params` is a Promise, `fetch` is not cached unless it passes `next.revalidate`, route
  handlers are not cached, and `revalidateTag` takes a second argument
  `[VERIFIED: local file web/node_modules/next/dist/docs/]`.
- `export const dynamic = "force-dynamic"` also turns off caching for every `fetch` in the
  route, while `await connection()` only makes the render wait for a request. Every page calls
  `connection()`, so it renders per request and still reuses the short per-fetch caches
  `[VERIFIED: local file web/node_modules/next/dist/docs/app/guides/caching-without-cache-components.md]`
  `[VERIFIED: local file web/node_modules/next/dist/docs/app/api-reference/functions/connection.md]`.
- The app is deployed on Vercel at https://suiteseal.vercel.app; its pages, API, badges and robots file answered with
  that domain in the badge markdown and the sitemap link `[VERIFIED: https://suiteseal.vercel.app on 2026-12-07]`.
- The RPC's `/status` returns the latest block height of `onyx-1`, which the header shows live
  `[VERIFIED: live request to https://rpc.onyx.testnets.gno.land:443/status on 2026-12-07]`.
- `next build` completed with every route compiled, and a local `next start` served every page,
  API route, badge and share image `[VERIFIED: local run on 2026-12-07]`.

### Gno language and gnoweb

- Inside a crossing function, `cur.Previous().Address()` identifies the caller
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/docs/resources/gno-interrealm.md]`.
- Realm tests are `func TestName(cur realm, t *testing.T)` and call crossing functions with
  `cross(cur)`. `testing.SetRealm(testing.NewUserRealm(addr))` changes the caller only for the
  frame that calls it `[VERIFIED: local runs of the realm tests, 2026-12-05]`.
- A panic inside a `cross(cur)` call aborts the call, and the builtin `revive` recovers it in tests
  `[VERIFIED: local runs of the realm tests, 2026-12-05]`.
- `gno.land/p/nt/avl/v0` provides `avl.Tree`, and `gno.land/p/nt/testutils/v0` provides
  `TestAddress` `[VERIFIED: local directory tools/gnoroot/examples/gno.land/p/nt]`.
- gnoweb renders `<gno-button href="…" label="…" />` as a button and `> [!NOTE]` as an alert
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/gnoweb/markdown/ext_buttons.go]`
  `[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/gnoweb/markdown/ext_alert.go]`.
- A link of the form `/r/<path>$help&func=<F>&<arg>=<value>` opens gnoweb's prefilled call form
  `[VERIFIED: live fetch of a $help page on https://onyx.testnets.gno.land, 2026-12-05]`.

### Adena

- `adena.AddEstablish`, `adena.GetAccount` and `adena.DoContract` with a `/vm.m_call` message are
  the wallet's injected API for connecting and signing a realm call
  `[VERIFIED: https://docs.adena.app/integrations/transactions/sign-and-send-a-transaction.md]`.

### The event

- Requirements: deploy and work on the Gno testnet with the deployment link, keep the code
  public, ship a genuine Gno component, and provide a repository, a README, a demo video and a
  short description `[VERIFIED: https://dorahacks.io/hackathon/gnome-tavern/detail]`.
- Judging weights: technical quality 40%, user appeal 20%, creativity 20%, docs and demo 20%
  `[VERIFIED: https://dorahacks.io/hackathon/gnome-tavern/detail]`.
- Submissions close `2026-12-18 01:00` UTC
  `[VERIFIED: https://dorahacks.io/hackathon/gnome-tavern/detail]`.
- Project names must not use a "Gno" prefix or branding that implies an official connection, and
  manipulated usage numbers are grounds for disqualification
  `[VERIFIED: DoraHacks Gnome Tavern terms, as pasted by the user on 2026-12-06]`.

### Gas on Onyx

- `Register("nym-suiteseal001")` on `gno.land/r/sys/namereg/v0` used 37,286,945 gas in gnokey's
  simulation and would add 2,383 bytes of storage for 238,300ugnot `[VERIFIED: gnokey output
  pasted by the user on 2026-12-07]`.
- `nym-suiteseal001` was registered to `g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0` at block
  1,692,361, transaction `TZBQbp8B6Dm3FBQjWpWErYujkHv/YN/9v7UtJTialps=`, for 288,300ugnot in total
  `[VERIFIED: gnokey output pasted by the user on 2026-12-07]`.
- Onyx's VM reports `vm.version=v1.8.1-rc.1` and refuses a package whose name differs from the
  last path element before `/vN`: `gno.land/r/nym-suiteseal001/v0` with `package suiteseal` failed,
  and the simulated publish used 1,231,380 gas before that check `[VERIFIED: gnokey output pasted by
  the user on 2026-12-07]`.
- The registry realm was published at `gno.land/r/nym-suiteseal001/suiteseal/v0`, block 1,695,002,
  transaction `BsAmU3yqLhRRlv5afig/AK9tr9W8MNhOLUrlUSCwNEk=`, using 83,535,573 gas `[VERIFIED: gnokey output pasted by the user on 2026-12-07]`. Its 5 files hash to
  `2c4f5ae4d17472f132035745e0767152e8e548461ad272cef6863ca80dfe93ee`, and its 25 tests pass when
  re-run from the chain `[VERIFIED: local run of tool/suiteseal.py check on 2026-12-07]`.
- The realm sealed itself as seal #1 at block 1,695,224 (`4n6qCvbsqo0IfqhvN0uhOxC1TDG/DaBplDZce8DRViw=`, 8,660,132 gas, 7,016 bytes),
  and `SetHomepage` set https://suiteseal.vercel.app at block 1,695,228 (`S+tZsSJQo/GTYsIbxyFM+tg5cXdlE6Hd95FJNHM8z64=`, 5,427,038 gas)
  `[VERIFIED: local file attestations/deployment.json; transactions looked up by hash on 2026-12-07]`. The realm holds 109,098 bytes, a deposit of 10,909,800ugnot `[VERIFIED: live vm/qstorage
  query on 2026-12-07]`.
- gnoweb serves the realm's home page at https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0 `[VERIFIED: HTTP 200 on 2026-12-07]`.
- A block holds at most 3,000,000,000 gas and 1,000,000 bytes of transactions `[VERIFIED: live
  consensus_params query to https://rpc.onyx.testnets.gno.land:443 on 2026-12-07]`.

- Adena exposes `adena.On("changedAccount", …)` and `adena.On("changedNetwork", …)`; the second
  reports the chain id, `onyx-1` for the Onyx testnet
  `[VERIFIED: https://docs.adena.app/integrations/detect-events/detect-a-network-change.md]`.
  `GetAccount` returns `coins` with the balance
  `[VERIFIED: https://docs.adena.app/integrations/get-account-info.md]`. The docs list no
  disconnect method for sites; the web app forgets the account locally and points to Adena's
  connected-apps setting `[VERIFIED: https://docs.adena.app/user-guide/sidebar-menu/settings/connected-apps.md]`.
- `auth/accounts/<address>` over ABCI returns the account's `coins` and `sequence` on Onyx
  `[VERIFIED: live query on 2026-12-07]`.

- Seal #2 (`gno.land/p/nt/avl/v0`, 82 tests) was confirmed by `g1nfv4g7p4lg0ytrunx6j9cx3nx0d4vyqhzrztp9` at block 1,875,119 with
  gno v1.8.0; `IsConfirmed("gno.land/p/nt/avl/v0", 1)` returns `true` `[VERIFIED: vm/qrender json/seal/2 and vm/qeval IsConfirmed on 2026-12-15]`.
- The demo video is public at https://youtu.be/rl5S1zAQs90 `[VERIFIED: YouTube oEmbed returned the video's title on
  2026-12-15]`.

## Assumptions

- `https://faucet.gno.land` funds `onyx-1` addresses. It answered HTTP 200, but nothing here
  requested funds `[ASSUMPTION]`.
- Imports of a package under test resolve through gno's loader and may come from the local
  `GNOROOT` copy rather than the chain `[ASSUMPTION]`.
- Onyx may be reset or replaced, and its state with it `[ASSUMPTION]`.

## Unknown

- The gas that `Confirm`, `Dispute` and `Request` need on Onyx `[UNKNOWN]`.
- Whether anyone other than the deployer will confirm seal #1 `[UNKNOWN]`.

- The gas and the storage deposit that publishing the registry (about 60 KB of source) needs
  `[UNKNOWN]`.
