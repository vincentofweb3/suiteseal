# Deploying SuiteSeal to the Gno testnet

Status on 2026-12-06: **not deployed.** No transaction has been signed or broadcast from this
repository, and the gas values below have not been confirmed by a real transaction `[UNKNOWN]`.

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
`[VERIFIED: gnokey query vm/qstorage on 2026-12-06]`. The registry's own deposit is `[UNKNOWN]`
until `--estimate` runs. Each seal and confirmation also locks a small deposit from its signer.

Everything is overridable: `GNO_REMOTE`, `GNO_CHAIN_ID`, `GNO_PKGPATH`.

## The realm path

`realm/gnomod.toml` declares `gno.land/r/nym-suiteseal001/v0`. Onyx enforces namespaces
`[VERIFIED: live qeval of gno.land/r/sys/names.IsEnabled() on 2026-11-30]`. Self-service names
must match `nym-<5 to 13 lowercase letters><3 digits>` and cost 0ugnot
`[VERIFIED: live render of gno.land/r/sys/namereg/v0 on 2026-11-30]`. `nym-suiteseal001` was not
taken, and registration was not paused `[VERIFIED: live qeval of IsNameTaken and IsPaused on
2026-12-06]`. Anyone can still register it first `[UNKNOWN]`. If someone does, pick another `nym-`
name and change `realm/gnomod.toml` and `web/config.js` to match.

The fallback needs no registration: publish under the deployer's own address,
`GNO_PKGPATH=gno.land/r/<g1 address>/suiteseal`, and update `web/config.js` to that path.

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
  -gas-wanted 5000000 -gas-fee 5000ugnot \
  -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 suiteseal-deployer
```

`Register(cur realm, username string)` must be called directly by a user account
`[VERIFIED: local file tools/gnoroot/examples/gno.land/r/sys/namereg/v0/users.gno]`. The gas values
are `[UNKNOWN]`. This call has not been run.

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
(1ugnot per 1000 gas).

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

### 8. Host the web app

The web app is static files in `web/`, with no build step.

1. Make the repository public on GitHub.
2. Settings → Pages → Source: **GitHub Actions**. `.github/workflows/pages.yml` publishes `web/`
   on every push to `main` `[ASSUMPTION]`: the workflow has not run yet.
3. The site lands at `https://<user>.github.io/<repo>/`. Put that URL and the repository URL into
   `web/config.js` (`repo`), push, then point the realm's home page at it:

```bash
GNO_KEY_NAME=suiteseal-deployer SUITESEAL_HOMEPAGE=https://<user>.github.io/<repo>/ \
  scripts/deploy.sh --skip-publish --skip-seal --skip-tests
```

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
