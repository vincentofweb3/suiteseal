# SuiteSeal demo: shot list

**The finished film is public at https://youtu.be/rl5S1zAQs90** (2:28, narrated by the author). It was built with
HyperFrames from the project in [`video/`](../video/), whose `SPEC.md` lists every number on screen.
The shot list below was the original plan for a screen recording.

Target length: about three and a half minutes. Use a terminal at 100 columns with a large font, and a browser
at 1280 px wide. Record from the repository root.

Shots marked **local** were run in this repository on 2026-12-06 against the live Onyx RPC, and the
output quoted here is what they printed. The registry is deployed and self-sealed since
2026-12-07, and every on-chain shot below has since happened on chain. Never show a hash or a
transaction that `attestations/deployment.json` or the chain does not contain.

Before recording:

```bash
./scripts/install-gno.sh
export PATH="$PWD/tools/bin:$PATH"
export GNO_KEY_NAME=suiteseal-deployer
(cd web && npm ci && npx next dev -p 3000)            # web app, in a second terminal
```

Or record the web shots on the deployment, https://suiteseal.vercel.app. The health shot needs
the first `Testnet scan` workflow run; until then `/health` says no scan has been published.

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

Web app: type `gno.land/p/nt/avl/v0` and press **Inspect**. The page opens at
`/pkg/gno.land/p/nt/avl/v0` with the file list and the source hash
`919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473`, computed by the server from the
chain. Press **Re-check in my browser** and show *✓ Your browser fetched the files from
rpc.onyx.testnets.gno.land and got the same hash*. Then run
`python3 tool/suiteseal.py digest --pkgpath gno.land/p/nt/avl/v0` in the terminal and show the
same hash. Both values were observed on 2026-12-06.

Voice-over: "Two independent implementations, one in Python and one in the browser, agree on the
fingerprint of the code that is on chain."

## Shot 4: the whole testnet, re-tested (1:20–1:45)

Web app: `/health`. Show the bar and the totals, filter by **Failing**, open one failing package
and its output tail on the package page. Then the **Badges** card on `/pkg/gno.land/p/nt/avl/v0`
and its markdown. The first scan, on 2026-12-07, found 3,346 packages: 1,676 passing, 87
failing, 1,555 without tests and 28 unresolved. Read the numbers off the page on the day you
record; later scans will differ.

Voice-over: "A scanner does this for every package on the testnet, every day, and keeps the
evidence. Any package page shows it, and any README can carry it as a badge."

## Shot 5: deploy, and SuiteSeal seals itself (1:45–2:10)

```bash
scripts/deploy.sh
```

Show steps 1 to 4: the local tests, the publish transaction, the re-run of the realm's tests from
the chain copy, and the `Seal` transaction. End on the summary block with the gnoweb link, both
`TX HASH` values and the self-seal number. Use only what the script printed. The real run is
recorded in `attestations/deployment.json`: seal #1 at block 1,695,224, `4n6qCvbsqo0IfqhvN0uhOxC1TDG/DaBplDZce8DRViw=`. The realm cannot
be published twice, so show that record and `scripts/verify-onchain.sh` instead of re-running it.

## Shot 6: the registry on gno.land (2:10–2:30)

Browser: the registry home on gnoweb, https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0. Show the totals table, *Recently sealed* with the self-seal,
then click through to the seal page: source hash, tests passed, sealer, the **Confirm** and
**Dispute** buttons.

## Shot 7: a second verifier confirms (2:30–2:50)

From a second person's key, not a second key of the deployer, open the checker's
`in a browser` link for the same package. Adena signs the prefilled `Confirm`. Back on the
package page the badge turns **✅ Confirmed**. If no second person is available, skip this
shot rather than fake it.

**Done on chain, 2026-12-15:** an outside tester confirmed seal #2 (`gno.land/p/nt/avl/v0`) from
`g1nfv4g7p4lg0ytrunx6j9cx3nx0d4vyqhzrztp9` at block 1,875,119. The seal and the badge read
**Confirmed** `[VERIFIED: vm/qrender json/seal/2 on 2026-12-15]`. The film predates it; the live
proof is https://suiteseal.vercel.app/seal/2.

## Shot 8: a wrong claim gets caught (2:50–3:05)

Local part: the realm rejects a confirmation whose numbers differ. This is
`TestConfirmRejectsDifferentResults`, which passes in `make test`:

```bash
tools/bin/gno test -v -run 'TestConfirmRejectsDifferentResults|TestDisputesOutweighing' ./realm
```

On-chain part: in the web app, a seal whose hash does not match the chain shows
`✗ does not match the chain` and offers only **Dispute**. The film uses a real case instead. Seal
#3 claimed 82 tests for a realm whose chain copy passes 24. The checker planned
`DISPUTE seal #3`, and the sealer withdrew it (`AUDIT.md`).

## Shot 9: gate a realm on it (3:05–3:25)

Web app, *Integrate* section: the `IsConfirmed` snippet, then `/developers` and one `curl` of
`/api/pkg/gno.land/p/nt/avl/v0`. Voice-over: "Any realm can import the
registry and refuse to depend on code nobody has independently verified."

## Closing card

**SuiteSeal**: verified test seals for Gno.land packages. Show https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0,
https://suiteseal.vercel.app and https://github.com/vincentofweb3/suiteseal.
