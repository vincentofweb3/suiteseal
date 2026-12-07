# SuiteSeal demo: shot list

Target length: about three minutes. Use a terminal at 100 columns with a large font, and a browser
at 1280 px wide. Record from the repository root.

Shots marked **local** were run in this repository on 2026-12-06 against the live Onyx RPC, and the
output quoted here is what they printed. Shots marked `[UNKNOWN]` need the registry deployed
first. Record them only after `scripts/deploy.sh` succeeds, and never show a hash or a transaction
that `attestations/deployment.json` does not contain.

Before recording:

```bash
./scripts/install-gno.sh
export PATH="$PWD/tools/bin:$PATH"
export GNO_KEY_NAME=suiteseal-deployer
python3 -m http.server 8080 --bind 127.0.0.1 -d web   # web app, in a second terminal
```

## Shot 1: the problem (0:00–0:20)

Browser: `https://onyx.testnets.gno.land/p/nt/avl/v0`, then scroll the file list to
`node_test.gno`, `tree_test.gno` and the `z_*_filetest.gno` files.

Voice-over: "Every package on Gno.land ships with its tests, and the chain keeps them. But nobody
checks that the code actually deployed still passes them. 'Tests pass' is a line in a README the
author controls."

## Shot 2: check a real package from the chain (0:20–0:55), local

```bash
python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/grc20/v0
```

Expected output, quoted in the README: 12 files from the chain, 7 of them test files, source hash
`c758842c…a59a88`, `✔ 19 passed`, then `next step ✔ SEAL` with a gnoweb link and a gnokey command.

Voice-over: "SuiteSeal downloaded every file straight from the chain, ran gno test on those exact
bytes and hashed them. Then it worked out what to record next."

## Shot 3: the same hash, computed in the browser (0:55–1:20), local

Web app: type `gno.land/p/nt/avl/v0` and press **Inspect**. Show the progress line *Fetched 10 files
from rpc.onyx.testnets.gno.land and hashed them in your browser* and the source hash
`919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473`. Then run
`python3 tool/suiteseal.py digest --pkgpath gno.land/p/nt/avl/v0` in the terminal and show the
same hash. Both values were observed on 2026-12-06.

Voice-over: "Two independent implementations, one in Python and one in the browser, agree on the
fingerprint of the code that is on chain."

## Shot 4: deploy, and SuiteSeal seals itself (1:20–1:50) `[UNKNOWN]`

```bash
scripts/deploy.sh
```

Show steps 1 to 4: the local tests, the publish transaction, the re-run of the realm's tests from
the chain copy, and the `Seal` transaction. End on the summary block with the gnoweb link, both
`TX HASH` values and the self-seal number. Use only what the script printed.

## Shot 5: the registry on gno.land (1:50–2:15) `[UNKNOWN]`

Browser: the registry home on gnoweb. Show the totals table, *Recently sealed* with the self-seal,
then click through to the seal page: source hash, tests passed, sealer, the **Confirm** and
**Dispute** buttons.

## Shot 6: a second verifier confirms (2:15–2:40) `[UNKNOWN]`

From a second person's key, not a second key of the deployer, open the checker's
`in a browser` link for the same package. Adena signs the prefilled `Confirm`. Back on the
package page the badge turns **✅ Confirmed**. If no second person is available, skip this
shot rather than fake it.

## Shot 7: a wrong claim gets caught (2:40–2:55), local plus `[UNKNOWN]`

Local part: the realm rejects a confirmation whose numbers differ. This is
`TestConfirmRejectsDifferentResults`, which passes in `make test`:

```bash
tools/bin/gno test -v -run 'TestConfirmRejectsDifferentResults|TestDisputesOutweighing' ./realm
```

On-chain part `[UNKNOWN]`: in the web app, a seal whose hash does not match the chain shows
`✗ does not match the chain` and offers only **Dispute**.

## Shot 8: gate a realm on it (2:55–3:10)

Web app, *Integrate* section: the `IsConfirmed` snippet. Voice-over: "Any realm can import the
registry and refuse to depend on code nobody has independently verified."

## Closing card

**SuiteSeal**: verified test seals for Gno.land packages. Show the gnoweb link and the repository
URL. Both are `[UNKNOWN]` until deployment and publication.
