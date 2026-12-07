# Deploying SuiteSeal to the Gno testnet

Status on 2026-12-07: **deployed and self-sealed.** [VERIFIED: local file attestations/deployment.json; transactions looked up by hash on 2026-12-07]

| Step | Block | Transaction | Gas used | Storage |
|---|---|---|---|---|
| Register `nym-suiteseal001` | 1,692,361 | `TZBQbp8B6Dm3FBQjWpWErYujkHv/YN/9v7UtJTialps=` | 37,286,945 | 2,383 bytes |
| Publish the realm | 1,695,002 | `BsAmU3yqLhRRlv5afig/AK9tr9W8MNhOLUrlUSCwNEk=` | 83,535,573 | 102,044 bytes |
| `Seal` (seal #1, 25 tests) | 1,695,224 | `4n6qCvbsqo0IfqhvN0uhOxC1TDG/DaBplDZce8DRViw=` | 8,660,132 | 7,016 bytes |
| `SetHomepage` | 1,695,228 | `S+tZsSJQo/GTYsIbxyFM+tg5cXdlE6Hd95FJNHM8z64=` | 5,427,038 | 38 bytes |

The realm holds 109,098 bytes, a deposit of 10,909,800ugnot `[VERIFIED: live vm/qstorage query on
2026-12-07]`. The four transactions cost the deployer 11.9 GNOT of its 100, almost all of it storage.
`scripts/verify-onchain.sh` reports seal #1 as matching the chain's source `[VERIFIED: local run on
2026-12-07]`. The publish row's storage is the realm's total minus the two later calls.

The self-check right after the publish ran before the node served the new realm and stopped; the
seal and homepage were sent with `scripts/deploy.sh --skip-publish`, and `deploy.sh` now retries
that check.

The steps that need a password (registering the name, publishing, sealing) run in **your own
terminal**. gnokey reads the password from the terminal, and the key never leaves
`~/.config/gno`.

> **Never paste a seed phrase anywhere**, including chat windows, issues, screenshots or this
> repository. If a mnemonic has been shown to anyone, treat that key as burned: run
> `tools/bin/gnokey delete <name>` and create a new one before funding it.

## The network

| | |
|---|---|
| Testnet | Onyx, the current Gno.land testnet `[VERIFIED: https://raw.githubusercontent.com/gnolang/gno/master/docs/resources/gnoland-networks.md]` |
| Chain id | `onyx-1` `[VERIFIED: gnoconnect meta tags served by https://onyx.testnets.gno.land on 2026-12-06]` |
| RPC | `https://rpc.onyx.testnets.gno.land:443`, answers browsers with `Access-Control-Allow-Origin: *` `[VERIFIED: live CORS preflight on 2026-12-06]` |
| gnoweb | `https://onyx.testnets.gno.land` `[VERIFIED: HTTP 200 on 2026-12-06]` |
| Gas price | 1ugnot per 1000 gas `[VERIFIED: gnokey query auth/gasprice on 2026-11-30]` |
| Storage price | 100ugnot per byte; default deposit ceiling 100000000ugnot per message `[VERIFIED: gnokey query params/vm:p:storage_price and params/vm:p:default_deposit on 2026-12-06]` |
| Faucet | `https://faucet.gno.land`; that it funds `onyx-1` is `[ASSUMPTION]` |

For scale: `gno.land/p/nt/avl/v0` occupies 4594 bytes of storage on Onyx, a deposit of 459400ugnot
`[VERIFIED: gnokey query vm/qstorage on 2026-12-06]`. The registry itself holds 109,098 bytes, a deposit of
10,909,800ugnot `[VERIFIED: live vm/qstorage query on 2026-12-07]`. Each seal and confirmation also locks a small deposit from its signer.

Everything is overridable: `GNO_REMOTE`, `GNO_CHAIN_ID`, `GNO_PKGPATH`.

## The realm path

`realm/gnomod.toml` declares `gno.land/r/nym-suiteseal001/suiteseal/v0`. Onyx enforces namespaces
`[VERIFIED: live qeval of gno.land/r/sys/names.IsEnabled() on 2026-11-30]`. Self-service names
must match `nym-<5 to 13 lowercase letters><3 digits>` and cost 0ugnot
`[VERIFIED: live render of gno.land/r/sys/namereg/v0 on 2026-11-30]`. `nym-suiteseal001` was not
taken, and registration was not paused `[VERIFIED: live qeval of IsNameTaken and IsPaused on
2026-12-06]`. It was registered to `g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0` at block 1,692,361,
transaction `TZBQbp8B6Dm3FBQjWpWErYujkHv/YN/9v7UtJTialps=` `[VERIFIED: gnokey output pasted by the
user on 2026-12-07]`.

The package name must match the last path element, ignoring a `/vN` suffix. Onyx's VM
(`v1.8.1-rc.1`) refused `gno.land/r/nym-suiteseal001/v0` with `package name "suiteseal" does not
match path element "nym-suiteseal001"`, during a simulation that broadcast nothing `[VERIFIED: gnokey
output pasted by the user on 2026-12-07]`. Local gno v1.8.0 does not run this check, so
`scripts/deploy.sh` does it before anything else. Other packages follow the same layout, such as
`gno.land/p/nym-moultest123/svg/v0`, which declares `package svg` `[VERIFIED: live vm/qfile query
on 2026-12-07]`.

The fallback needs no registration: publish under the deployer's own address,
`GNO_PKGPATH=gno.land/r/<g1 address>/suiteseal`, and set `NEXT_PUBLIC_SUITESEAL_REGISTRY` to that
path.

## Runbook

### 1. Toolchain

```bash
./scripts/install-gno.sh
export PATH="$PWD/tools/bin:$PATH"
```

The script installs `gno` and `gnokey` v1.8.0 into `tools/bin/`, each checked against the release
`CHECKSUMS.txt`. It also extracts the matching stdlibs into `tools/gnoroot/` after checking the
source tarball against a pinned sha256. `tools/` is git-ignored.

### 2. Key, outside the repository

```bash
gnokey add suiteseal-deployer
gnokey list
```

Write the mnemonic on paper or in a password manager. gnokey keeps its keybase in `$GNOHOME`, then
the deprecated `$GNO_HOME`, then `~/.config/gno` on Linux
`[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gnovm/pkg/gnoenv/gnohome.go]`.
`scripts/deploy.sh` refuses to run when that directory is inside this repository, or when a
`keys.db` appears anywhere in it.

### 3. Funds

Paste the `g1…` address from `gnokey list` into the faucet. Check the balance without a key:

```bash
gnokey query bank/balances/<g1 address> -remote https://rpc.onyx.testnets.gno.land:443
```

### 4. Register the namespace

```bash
gnokey maketx call -pkgpath gno.land/r/sys/namereg/v0 -func Register \
  -args nym-suiteseal001 \
  -gas-wanted 50000000 -gas-fee 50000ugnot \
  -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 suiteseal-deployer
```

`Register(cur realm, username string)` must be called directly by a user account
`[VERIFIED: local file tools/gnoroot/examples/gno.land/r/sys/namereg/v0/users.gno]`. Registration
costs 0ugnot `[VERIFIED: live render of gno.land/r/sys/namereg/v0 on 2026-12-07]`. gnokey's
simulation of this call used 37,286,945 gas and 2,383 bytes of storage (238,300ugnot), so a
5,000,000 gas limit fails with `out of gas` before anything is broadcast `[VERIFIED: gnokey output
pasted by the user on 2026-12-07]`. The 50,000,000 above leaves room.

### 5. Rehearse

```bash
export GNO_KEY_NAME=suiteseal-deployer
scripts/deploy.sh --dry-run
scripts/deploy.sh --estimate
```

`--dry-run` needs no network and no keybase. `--estimate` signs the publish and sends it with
`-simulate only`, so the node reports `GAS USED` without broadcasting
`[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/docs/resources/gas-fees.md]`. If it
reports out of gas, raise `GNO_ADDPKG_GAS_WANTED` and `GNO_ADDPKG_GAS_FEE` together
(1ugnot per 1000 gas). A block holds at most 3,000,000,000 gas `[VERIFIED: live
consensus_params query on 2026-12-07]`. The defaults are 500,000,000 gas for the publish and
100,000,000 per call, priced at that rate; the fee is paid in full whatever the call uses.

### 6. Deploy

```bash
scripts/deploy.sh
```

In order, the script:

1. runs `gno test -v ./realm` and stops on any failure;
2. runs a preflight: deployer address, balance, path not taken, namespace permission;
3. publishes with `gnokey maketx addpkg -pkgpath "$GNO_PKGPATH" -pkgdir ./realm …`;
4. downloads the published realm back from the chain and re-runs its tests with
   `python3 tool/suiteseal.py check --pkgpath "$GNO_PKGPATH" --json`;
5. records that result as the first seal, with `gnokey maketx call … -func Seal …`;
6. calls `SetHomepage` when `SUITESEAL_HOMEPAGE` is set (step 8).

gnokey asks for the password at each transaction. Its output carries `TX HASH:` in base64
`[VERIFIED: https://github.com/gnolang/gno/blob/v1.8.0/gno.land/pkg/keyscli/root.go]`. The script
prints the hashes and the gnoweb links, and writes them to `attestations/deployment.json`. If the
realm is published but the seal failed, rerun with `--skip-publish`.

### 7. Verify

```bash
scripts/verify-onchain.sh
```

The script reads the registry path and the node from `attestations/deployment.json`. It asks the
registry for the realm's own seal through `vm/qrender`, downloads the realm's source through
`vm/qfile`, and shows whether the seal's source hash matches. Exit status 0 means sealed and
matching. `scripts/verify-onchain.sh gno.land/p/nt/avl/v0` does the same for any package.

### 8. Host the web app on Vercel

The web app in `web/` is a Next.js 16 app. It renders pages on the server from the chain, so it
needs a Node host. It runs on Vercel at https://suiteseal.vercel.app with the steps below and no environment
variables `[VERIFIED: https://suiteseal.vercel.app on 2026-12-07]`.

1. On vercel.com, **Add New → Project**, import the GitHub repository.
2. Set **Root Directory** to `web`. The framework preset is detected as Next.js; keep the default
   build command (`next build`) and install command (`npm install`).
3. Environment variables are optional. Every one has a default for Onyx:

   | Variable | Default |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | the Vercel production URL; set it once you know the final domain, for badges and share links |
   | `NEXT_PUBLIC_SUITESEAL_REGISTRY` | `gno.land/r/nym-suiteseal001/suiteseal/v0` |
   | `NEXT_PUBLIC_SUITESEAL_RPC` | `https://rpc.onyx.testnets.gno.land:443` |
   | `NEXT_PUBLIC_SUITESEAL_GNOWEB` | `https://onyx.testnets.gno.land` |
   | `NEXT_PUBLIC_SUITESEAL_CHAIN_ID` | `onyx-1` |
   | `NEXT_PUBLIC_SUITESEAL_REPO` | `https://github.com/vincentofweb3/suiteseal` |
   | `SUITESEAL_SCAN_URL` | `<repo>/releases/download/scan-latest/latest.json` |

   None of them is a secret; the app holds no key and signs nothing on the server.
4. Deploy. Every push to `main` redeploys. The scan workflow publishes to a release instead of
   pushing a commit, so it does not trigger builds.
5. Point the realm's home page at the app:

```bash
GNO_KEY_NAME=suiteseal-deployer SUITESEAL_HOMEPAGE=https://suiteseal.vercel.app \
  scripts/deploy.sh --skip-publish --skip-seal --skip-tests
```

6. Start the first testnet scan: **Actions → Testnet scan → Run workflow**. It then runs every day
   at 03:17 UTC. `/health` shows "No scan has been published yet" until the first run finishes.

### 9. Seed the registry honestly

Seal a few real packages from your key with `python3 tool/suiteseal.py check --pkgpath …`, using
the link or the gnokey command it prints. Then ask other builders, for example in the
`#gnome-tavern-hackathon` Discord channel, to confirm or dispute those seals from their own keys.
Do not confirm your own seals from extra addresses. The registry cannot stop that, but the
hackathon rules treat manipulated usage numbers as grounds for disqualification
`[VERIFIED: DoraHacks Gnome Tavern terms, section 8, as pasted by the user on 2026-12-06]`.

### 10. Record

Copy the gnoweb link and the transaction hashes from `attestations/deployment.json` into the README
table and the DoraHacks submission. Replace the `[UNKNOWN]` deployment markers there and in
`docs/DEMO.md` only with values from that file.
