#!/usr/bin/env bash
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

GNO="${GNO:-$ROOT/tools/bin/gno}"
if ! command -v "$GNO" >/dev/null 2>&1 && [ ! -x "$GNO" ]; then
  echo "gno toolchain not found; run scripts/install-gno.sh first" >&2
  exit 1
fi
if [ -z "${GNOROOT:-}" ] && [ -d "$ROOT/tools/gnoroot/gnovm/stdlibs" ]; then
  export GNOROOT="$ROOT/tools/gnoroot"
fi

status=0

echo "=== realm tests ==="
if "$GNO" test ./realm; then
  echo "realm tests: PASS"
else
  echo "realm tests: FAIL"
  status=1
fi

echo "=== realm format ==="
if "$GNO" fmt -diff ./realm >/dev/null; then
  echo "realm format: PASS"
else
  echo "realm format: FAIL"
  status=1
fi

echo "=== checker selftest ==="
if python3 tool/suiteseal.py selftest; then
  echo "checker selftest: PASS"
else
  echo "checker selftest: FAIL"
  status=1
fi

echo "=== scanner selftest ==="
if python3 tool/scan.py selftest; then
  echo "scanner selftest: PASS"
else
  echo "scanner selftest: FAIL"
  status=1
fi

echo "=== web tests ==="
if command -v node >/dev/null 2>&1; then
  if node --test web/test/core.test.ts web/test/badge.test.ts >/dev/null; then
    echo "web tests: PASS"
  else
    node --test web/test/core.test.ts web/test/badge.test.ts
    echo "web tests: FAIL"
    status=1
  fi
else
  echo "web tests: SKIPPED (node is not installed)"
fi

echo "=== scripts ==="
scripts_ok=1
for script in scripts/*.sh; do
  bash -n "$script" || scripts_ok=0
done
if ! GNO_KEY_NAME=check-dry-run scripts/deploy.sh --dry-run --skip-tests >/dev/null; then
  scripts_ok=0
fi
if env -u GNO_KEY_NAME scripts/deploy.sh --dry-run --skip-tests >/dev/null 2>&1; then
  echo "deploy.sh ran without GNO_KEY_NAME"
  scripts_ok=0
fi
if GNO_KEY_NAME=check-dry-run GNO_PKGPATH=gno.land/r/nym-suiteseal001/v0 scripts/deploy.sh --dry-run --skip-tests >/dev/null 2>&1; then
  echo "deploy.sh accepted a path whose last element does not match the package name"
  scripts_ok=0
fi
if [ "$scripts_ok" -eq 1 ]; then
  echo "scripts: PASS"
else
  echo "scripts: FAIL"
  status=1
fi

exit "$status"
