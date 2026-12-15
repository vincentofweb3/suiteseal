# SuiteSeal: DoraHacks submission (Gnome Tavern Hackathon)

Deadline: 2026-12-18 01:00 UTC `[VERIFIED: DoraHacks listing, as quoted in the project notes]`.

## Requirements checklist

| Requirement | Where it is met |
|---|---|
| Live deployment on the Gno.land testnet, with the link | https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0, published at block 1,695,002 `[VERIFIED: local file attestations/deployment.json]` |
| A public repository | https://github.com/vincentofweb3/suiteseal `[VERIFIED: gh repo view reports PUBLIC on 2026-12-15]` |
| A genuine Gno component | the registry realm in [`realm/`](../realm/), with 25 realm tests |
| A README | [`README.md`](../README.md) |
| A demo video | https://youtu.be/rl5S1zAQs90 `[VERIFIED: YouTube oEmbed on 2026-12-15]` |
| A short description | below |
| The name does not start with "Gno" or imply an official connection | "SuiteSeal", with "an independent community project, not run or endorsed by Gno.land" in the site footer and the video description |

## Form fields (DoraHacks "Create a new Build")

| Field | Value |
|---|---|
| **Logo** (Upload Logo) | [`docs/brand/suiteseal-logo.png`](brand/suiteseal-logo.png), 1024×1024. Also in the folder: a transparent PNG, a dark-background PNG and the SVG |
| **Name of your Build** | SuiteSeal |
| **Brief description** | Re-run any Gno.land package's tests from the chain and seal the result on-chain, for anyone to confirm or dispute. |
| **Tags** | Gno.land, Developer Tools, Testing, Security, Infrastructure, Open Source |
| **Website** (the globe field) | https://suiteseal.vercel.app |
| **+ GitHub Repo** | https://github.com/vincentofweb3/suiteseal |
| **+ Video** | https://youtu.be/rl5S1zAQs90 |
| **+ Other** | https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0 (the live realm on Onyx) |
| **Team Info**, **Contact Info** | your own details; contact info is visible only to organizers |

**Description** (paste into the editor as is; it is Markdown):

```markdown
Know the code you import actually passes its tests.

▶ Demo (2:28): https://youtu.be/rl5S1zAQs90

## The problem
Every package on Gno.land ships with its test files, and the chain keeps them. But nobody checks that the code actually deployed still passes those tests. When we re-ran every package on the Onyx testnet straight from the chain, 95 of 3,958 failed their own tests (scan of 2026-12-09).

## How it works
1. **Fetch** the package's exact files from the chain with `vm/qfile`: the bytes the VM runs, test files included.
2. **Hash** them into one source fingerprint. The CLI and your browser compute the same hash.
3. **Re-run** `gno test` on that exact copy.
4. **Seal** the result in a registry realm on Gno.land. Other builders repeat the check and **confirm** or **dispute** it. The realm accepts a confirmation only if its source hash and test count match the seal exactly, never from the sealer, and only one vote per address.

## Key features
- **Live registry on Onyx**: `gno.land/r/nym-suiteseal001/suiteseal/v0`, which seals itself as seal #1 (25 tests).
- **Independent confirmation, on chain**: seal #2, `gno.land/p/nt/avl/v0` with 82 tests, was confirmed by an outside tester who re-ran the checker on their own machine. `IsConfirmed("gno.land/p/nt/avl/v0", 1)` returns `true`.
- **Mistakes get caught**: seal #3 claimed 82 tests, a second run from the chain found 24, the checker planned a dispute, and the sealer withdrew it.
- **Gate your realm**: `if !suiteseal.IsConfirmed("gno.land/p/...", 1) { panic(...) }`
- **Web app**: inspect any package, re-check its hash in your browser, sign with Adena, browse the testnet's health, try the JSON API live.
- **README badges** and a **JSON API** with open CORS.
- **Testnet health**: a GitHub Action re-tests every package on the testnet daily and publishes the results.

## Tech stack
- Gno: the registry realm, with 25 realm tests.
- Python, standard library only: the checker CLI and the testnet scanner.
- Next.js 16 and TypeScript on Vercel: the web app, which reads the chain on every request.
- Adena wallet for signing; GitHub Actions for CI and the daily scan.

## Hackathon requirements
- **Live deployment on the Gno.land testnet**: https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0
- **Public repository**: https://github.com/vincentofweb3/suiteseal
- **Gno component**: the registry realm in `realm/`
- **README**: https://github.com/vincentofweb3/suiteseal#readme
- **Demo video**: https://youtu.be/rl5S1zAQs90
- **Try it**: https://suiteseal.vercel.app, and the step-by-step tester guide in `docs/TESTER-GUIDE.md`

## Honest limits
A seal is a claim; it becomes evidence through confirmations. The realm cannot tell whether two addresses belong to one person, so the voter list is public. Test counts are reported by verifiers, not executed on chain. Everything runs on the Onyx testnet.

SuiteSeal is an independent community project, not run or endorsed by Gno.land.
```

## Before pressing submit

- Open each link above in a private window: the site, the gnoweb realm, the repository and the
  video.
- If the form asks whether AI tools were used, answer it truthfully: the code, docs and video were
  built with Claude Code `[ASSUMPTION: the form may or may not ask]`.
- The numbers in the description come from the scan of 2026-12-09 and the chain on 2026-12-15.
  The daily scan keeps running, so the live site may show slightly different totals by judging
  time; the description gives its date.
