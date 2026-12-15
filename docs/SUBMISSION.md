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

## Form fields

**Name:** SuiteSeal

**One-line pitch:** Know the code you import actually passes its tests. SuiteSeal re-runs any
Gno.land package's tests from the chain and seals the result on chain, where anyone can confirm or
dispute it.

**Links:**
- Live app: https://suiteseal.vercel.app
- Registry realm on Onyx: https://onyx.testnets.gno.land/r/nym-suiteseal001/suiteseal/v0
- Repository: https://github.com/vincentofweb3/suiteseal
- Demo video: https://youtu.be/rl5S1zAQs90

**Description** (Markdown, paste as is):

```markdown
## The problem
Every package on Gno.land ships with its test files, and the chain keeps them. But nobody checks that the code actually deployed still passes those tests. When we re-ran every package on the Onyx testnet straight from the chain, 95 of 3,958 failed their own tests (scan of 2026-12-09).

## What SuiteSeal does
1. **Fetch** the package's exact files from the chain with `vm/qfile`: the bytes the VM runs, test files included.
2. **Hash** them into one source fingerprint. The CLI and your browser compute the same hash.
3. **Re-run** `gno test` on that exact copy.
4. **Seal** the result in a registry realm on Gno.land. Other builders repeat the check and **confirm** or **dispute** it. The realm accepts a confirmation only if its source hash and test count match the seal exactly, never from the sealer, and only one vote per address.

## Live on the Onyx testnet
- Registry realm: `gno.land/r/nym-suiteseal001/suiteseal/v0`, which seals itself as seal #1 (25 tests).
- Seal #2, `gno.land/p/nt/avl/v0` with 82 tests, was **independently confirmed** by an outside tester who re-ran the checker on their own machine. `IsConfirmed("gno.land/p/nt/avl/v0", 1)` now returns `true` on chain.
- A real mistake was caught: seal #3 claimed 82 tests, a second run from the chain found 24, the checker planned a dispute, and the sealer withdrew it.

## For builders
- **Gate your realm** on verified code: `if !suiteseal.IsConfirmed("gno.land/p/...", 1) { panic(...) }`
- **README badges** for seal status and scan result, and a **JSON API** with open CORS.
- **A CLI** (Python standard library only) that plans the next step: seal, confirm or dispute.
- **Testnet health**: a GitHub Action re-tests every package on the testnet daily and publishes the results.

## Stack
A Gno realm with 25 tests; a Python CLI and scanner; a Next.js 16 web app on Vercel that reads the chain on every request; Adena for signing; GitHub Actions for CI and the daily scan.

## Honest limits
A seal is a claim; it becomes evidence through confirmations. The realm cannot tell whether two addresses belong to one person, so the voter list is public. Test counts are reported by verifiers, not executed on chain. Everything is on the Onyx testnet.
```

**Tech tags:** Gno, Gno.land, Onyx testnet, Go, Python, Next.js, TypeScript, Adena, GitHub Actions

## Before pressing submit

- Open each link above in a private window: the site, the gnoweb realm, the repository and the
  video.
- If the form asks whether AI tools were used, answer it truthfully: the code, docs and video were
  built with Claude Code `[ASSUMPTION: the form may or may not ask]`.
- The numbers in the description come from the scan of 2026-12-09 and the chain on 2026-12-15.
  The daily scan keeps running, so the live site may show slightly different totals by judging
  time; the description gives its date.
