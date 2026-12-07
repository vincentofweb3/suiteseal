# Agent rules for SuiteSeal

## Boundaries

- This project is ours. Everything under `realm/`, `tool/`, `web/`, `scripts/` and `docs/` is editable.
- Never commit a private key, a seed phrase or a wallet file. `gnokey` keys stay outside the
  repository, and the toolchain download lands in `tools/bin/`, which is ignored.
- The realm module path `gno.land/r/nym-suiteseal001/v0` is the deployment identity. It was
  `gno.land/r/suiteseal/v0` until 2026-12-06 and changed because Onyx enforces namespaces, so an
  ordinary key cannot publish there (`docs/DEPLOY.md`). `web/config.js` and
  `FALLBACK_REGISTRY` in `tool/suiteseal.py` carry the same path; the realm's own links follow
  `cur.PkgPath()`. Changing it means changing the deployment, so do not change it
  casually.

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
- Python code uses the standard library only and must pass `python3 tool/suiteseal.py selftest`.
- No inline comments in source files.

## Validation

```bash
./scripts/install-gno.sh
./scripts/check.sh
```

`scripts/check.sh` must report `realm tests: PASS`, `realm format: PASS`,
`checker selftest: PASS`, `web core: PASS` and `scripts: PASS`.
