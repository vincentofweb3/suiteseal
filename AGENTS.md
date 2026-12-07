# Agent rules for SuiteSeal

## Boundaries

- This project is ours. Everything under `realm/`, `tool/`, `web/`, `scripts/` and `docs/` is editable.
- Never commit a private key, a seed phrase or a wallet file. `gnokey` keys stay outside the
  repository, and the toolchain download lands in `tools/bin/`, which is ignored.
- The realm module path `gno.land/r/nym-suiteseal001/suiteseal/v0` is the deployment identity.
  It was `gno.land/r/suiteseal/v0` until 2026-12-06, because Onyx enforces namespaces, and
  `gno.land/r/nym-suiteseal001/v0` until 2026-12-07, because Onyx's VM requires the package name
  (`suiteseal`) to match the last path element before a `/vN` suffix (`docs/DEPLOY.md`).
  `scripts/deploy.sh` checks that rule before anything else. The `registry` default in
  `web/lib/config.ts` and `FALLBACK_REGISTRY` in `tool/suiteseal.py` carry the same path; the
  realm's own links follow `cur.PkgPath()`. Changing it means changing the deployment, so do not
  change it casually.

## Conventions

- Gno sources are formatted with `gno fmt -w ./realm`; `gno fmt -diff ./realm` must be clean.
- Realm tests follow the Gno convention `func TestName(cur realm, t *testing.T)`.
- A test calls a crossing function with `cross(cur)`. To act as a user it calls
  `testing.SetRealm(testing.NewUserRealm(addr))` inline, in the test function itself, right
  before the call: inside a helper or a closure it does not change the caller. A panic inside a
  `cross(cur)` call becomes an abort, which the tests catch with the builtin `revive`
  (`expectAbort` in `realm/suiteseal_test.gno`).
- The realm panics with plain strings, not error values, because a Gno type assertion to an
  interface type is not supported.
- Python code uses the standard library only and must pass `python3 tool/suiteseal.py selftest`
  and `python3 tool/scan.py selftest`.
- The web app in `web/` is Next.js 16 with the App Router. Read the bundled docs in
  `web/node_modules/next/dist/docs/` before relying on remembered Next.js behaviour: `params` is a
  Promise, `fetch` is uncached unless it passes `next.revalidate`, and `revalidateTag` takes two
  arguments.
- `web/lib/core.ts` must keep the source hash identical to `tool/suiteseal.py`; both are tested
  against the same pinned vectors.
- No inline comments in source files.

## Validation

```bash
./scripts/install-gno.sh
./scripts/check.sh
cd web && npm ci && npm run typecheck && npm run build
```

`scripts/check.sh` must report `realm tests: PASS`, `realm format: PASS`,
`checker selftest: PASS`, `scanner selftest: PASS`, `web tests: PASS` and `scripts: PASS`.
