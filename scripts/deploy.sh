#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

GNO="${GNO:-tools/bin/gno}"
GNOKEY="${GNOKEY:-tools/bin/gnokey}"
PYTHON="${PYTHON:-python3}"
if [ -z "${GNOROOT:-}" ] && [ -d "$ROOT/tools/gnoroot/gnovm/stdlibs" ]; then
  export GNOROOT="$ROOT/tools/gnoroot"
fi

REMOTE="${GNO_REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
CHAIN_ID="${GNO_CHAIN_ID:-onyx-1}"
PKGPATH="${GNO_PKGPATH:-$(sed -n 's/^module *= *"\(.*\)"$/\1/p' realm/gnomod.toml)}"
ADDPKG_GAS_WANTED="${GNO_ADDPKG_GAS_WANTED:-500000000}"
ADDPKG_GAS_FEE="${GNO_ADDPKG_GAS_FEE:-500000ugnot}"
ADDPKG_MAX_DEPOSIT="${GNO_ADDPKG_MAX_DEPOSIT:-}"
CALL_GAS_WANTED="${GNO_CALL_GAS_WANTED:-100000000}"
CALL_GAS_FEE="${GNO_CALL_GAS_FEE:-100000ugnot}"
SELF_CHECK_ATTEMPTS="${SUITESEAL_SELF_CHECK_ATTEMPTS:-4}"
SELF_CHECK_DELAY="${SUITESEAL_SELF_CHECK_DELAY:-10}"
NOTE="${SUITESEAL_NOTE:-self-seal at deployment}"
HOMEPAGE="${SUITESEAL_HOMEPAGE:-}"
KEY_HOME="${GNOHOME:-${GNO_HOME:-}}"

MODE="broadcast"
PUBLISH=1
SEAL=1
RUN_TESTS=1
WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

usage() {
  cat <<'EOF'
Usage: GNO_KEY_NAME=<gnokey key name> scripts/deploy.sh [--dry-run | --estimate] [--skip-publish] [--skip-seal] [--skip-tests]

Deploys the SuiteSeal registry and makes it seal itself:
  1. runs the realm tests locally
  2. publishes realm/ with `gnokey maketx addpkg`
  3. downloads the published realm back from the chain and re-runs its tests there
  4. records that result as the registry's first seal with `gnokey maketx call Seal`
  5. sets the web app link with `SetHomepage` when SUITESEAL_HOMEPAGE is set

  --dry-run       print the exact gnokey calls and stop; no key lookup, no network writes
  --estimate      sign and simulate the publish call on the node (-simulate only); nothing is broadcast
  --skip-publish  the realm is already published at GNO_PKGPATH; only seal it
  --skip-seal     publish only
  --skip-tests    do not run the local realm tests first

Environment (defaults in brackets):
  GNO_KEY_NAME            required; a key name in the gnokey keybase, never the key itself
  GNOHOME                 gnokey home holding the keybase [gnokey default]; must be outside this repo
  GNO_REMOTE              [https://rpc.onyx.testnets.gno.land:443]
  GNO_CHAIN_ID            [onyx-1]
  GNO_PKGPATH             [module in realm/gnomod.toml]
  GNO_ADDPKG_GAS_WANTED   [500000000]    GNO_ADDPKG_GAS_FEE  [500000ugnot]
  GNO_ADDPKG_MAX_DEPOSIT  [chain default_deposit]
  GNO_CALL_GAS_WANTED     [100000000]    GNO_CALL_GAS_FEE    [100000ugnot]
  SUITESEAL_NOTE          [self-seal at deployment]
  SUITESEAL_HOMEPAGE      [unset] https URL of the hosted web app
EOF
}

die() {
  printf '\nerror: %s\n' "$1" >&2
  exit 1
}

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
  export FORCE_COLOR=1
else
  BOLD=""
  RESET=""
fi

step() {
  printf '\n%s%s%s\n' "$BOLD" "$1" "$RESET"
}

info() {
  printf '  %-14s %s\n' "$1" "$2"
}

parse_flags() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --dry-run) MODE="dry-run" ;;
      --estimate) MODE="estimate" ;;
      --skip-publish) PUBLISH=0 ;;
      --skip-seal) SEAL=0 ;;
      --skip-tests) RUN_TESTS=0 ;;
      -h | --help)
        usage
        exit 0
        ;;
      *)
        usage >&2
        die "unknown flag $1"
        ;;
    esac
    shift
  done
}

require_key_name() {
  local name="${GNO_KEY_NAME:-}"
  if [ -z "$name" ]; then
    die "GNO_KEY_NAME is not set. Create a key outside this repository with 'gnokey add <name>', then run GNO_KEY_NAME=<name> scripts/deploy.sh --dry-run"
  fi
  if [[ "$name" =~ [[:space:]] ]] || [ "${#name}" -gt 64 ] || [[ "$name" =~ ^(0x)?[0-9a-fA-F]{64}$ ]]; then
    die "GNO_KEY_NAME must name a key in the gnokey keybase; it looks like a mnemonic or a private key. The value was not printed."
  fi
}

resolved_key_home() {
  if [ -n "$KEY_HOME" ]; then
    echo "$KEY_HOME"
  elif [ "$(uname -s)" = "Darwin" ]; then
    echo "$HOME/Library/Application Support/gno"
  else
    echo "${XDG_CONFIG_HOME:-$HOME/.config}/gno"
  fi
}

require_keybase_outside_repo() {
  local home physical
  home="$(resolved_key_home)"
  physical="$(cd "$home" 2>/dev/null && pwd -P || echo "$home")"
  case "$physical/" in
    "$ROOT"/* | "$(cd "$ROOT" && pwd -P)"/*)
      die "the gnokey home $home is inside this repository; move the keybase out and point GNOHOME at it"
      ;;
  esac
  if find "$ROOT" \( -path "$ROOT/tools" -o -path "$ROOT/.git" \) -prune -o -name 'keys.db' -print | grep -q .; then
    die "a gnokey keybase (keys.db) exists inside this repository; move it out before deploying"
  fi
}

require_tool() {
  if ! command -v "$1" >/dev/null 2>&1; then
    die "$1 not found; run scripts/install-gno.sh"
  fi
}

run_local_tests() {
  local log="$WORKDIR/gno-test.log" count
  if [ "$RUN_TESTS" -eq 0 ]; then
    info "tests" "skipped (--skip-tests)"
    return
  fi
  require_tool "$GNO"
  info "running" "$GNO test -v ./realm"
  if ! "$GNO" test -v ./realm >"$log" 2>&1; then
    tail -n 30 "$log" >&2
    die "the realm tests failed; nothing was published"
  fi
  if grep -q '^--- FAIL: ' "$log"; then
    die "the test log contains a failure; nothing was published"
  fi
  count="$(grep -c '^--- PASS: ' "$log" || true)"
  [ "$count" -gt 0 ] || die "gno test reported no passing test"
  info "result" "$count passed, 0 failed"
}

compose_publish() {
  local deposit_flag=() simulate_flag=() home=()
  if [ -n "$ADDPKG_MAX_DEPOSIT" ]; then deposit_flag=(-max-deposit "$ADDPKG_MAX_DEPOSIT"); fi
  if [ "$MODE" = "estimate" ]; then simulate_flag=(-simulate only); fi
  if [ -n "$KEY_HOME" ]; then home=(-home "$KEY_HOME"); fi
  PUBLISH_COMMAND=(
    "$GNOKEY" maketx addpkg
    -pkgpath "$PKGPATH"
    -pkgdir ./realm
    -gas-wanted "$ADDPKG_GAS_WANTED"
    -gas-fee "$ADDPKG_GAS_FEE"
    ${deposit_flag[@]+"${deposit_flag[@]}"}
    ${simulate_flag[@]+"${simulate_flag[@]}"}
    -broadcast
    -chainid "$CHAIN_ID"
    -remote "$REMOTE"
    ${home[@]+"${home[@]}"}
    "$GNO_KEY_NAME"
  )
}

compose_call() {
  local function="$1" home=()
  shift
  if [ -n "$KEY_HOME" ]; then home=(-home "$KEY_HOME"); fi
  CALL_COMMAND=("$GNOKEY" maketx call -pkgpath "$PKGPATH" -func "$function")
  local argument
  for argument in "$@"; do
    CALL_COMMAND+=(-args "$argument")
  done
  CALL_COMMAND+=(
    -gas-wanted "$CALL_GAS_WANTED"
    -gas-fee "$CALL_GAS_FEE"
    -broadcast
    -chainid "$CHAIN_ID"
    -remote "$REMOTE"
    ${home[@]+"${home[@]}"}
    "$GNO_KEY_NAME"
  )
}

quote_argument() {
  if [[ "$1" =~ ^[A-Za-z0-9_./:=@+,-]+$ ]]; then
    printf '%s' "$1"
  else
    printf "'%s'" "${1//\'/\'\\\'\'}"
  fi
}

show_command() {
  local rendered="" argument last_index index=0
  last_index=$(($# - 1))
  for argument in "$@"; do
    if [ "$index" -eq "$last_index" ]; then
      rendered+=' "$GNO_KEY_NAME"'
    elif [[ "$argument" == -* ]] && [ "$index" -gt 2 ]; then
      rendered+=$' \\\n      '"$argument"
    else
      rendered+=" $(quote_argument "$argument")"
    fi
    index=$((index + 1))
  done
  printf '  %s\n' "${rendered# }"
}

expected_package_name() {
  local last="${1##*/}" rest="${1%/*}"
  if [[ "$last" =~ ^v[0-9]+$ ]]; then
    printf '%s\n' "${rest##*/}"
  else
    printf '%s\n' "$last"
  fi
}

realm_package_name() {
  local file
  for file in realm/*.gno; do
    case "$file" in
      *_test.gno | *_filetest.gno) continue ;;
    esac
    sed -n 's/^package \([A-Za-z_][A-Za-z0-9_]*\).*/\1/p' "$file" | head -n 1
    return
  done
}

require_package_name_matches_path() {
  local expected actual
  expected="$(expected_package_name "$PKGPATH")"
  actual="$(realm_package_name)"
  if [ "$expected" != "$actual" ]; then
    die "the realm declares package '$actual', but $PKGPATH needs the package name '$expected'.
       The chain requires the package name to match the last path element, ignoring a /vN suffix.
       Use a path such as gno.land/r/<namespace>/$actual/v0 in realm/gnomod.toml or GNO_PKGPATH."
  fi
}

namespace_of() {
  echo "$1" | sed -n 's#^[^/]*/[rp]/\([^/]*\).*#\1#p'
}

query_data() {
  { "$GNOKEY" query "$1" -data "${2:-}" -remote "$REMOTE" 2>/dev/null || true; } | sed -n 's/^data: //p'
}

deployer_address() {
  local home=()
  if [ -n "$KEY_HOME" ]; then home=(-home "$KEY_HOME"); fi
  { "$GNOKEY" list ${home[@]+"${home[@]}"} 2>/dev/null || true; } |
    awk -v name="$GNO_KEY_NAME" '$2 == name { for (i = 1; i <= NF; i++) if ($i == "addr:") { print $(i + 1); exit } }'
}

realm_exists() {
  "$GNOKEY" query vm/qfile -data "$PKGPATH" -remote "$REMOTE" >/dev/null 2>&1
}

preflight() {
  local address namespace authorized balance
  require_tool "$GNOKEY"
  address="$(deployer_address)"
  [ -n "$address" ] || die "no key named by GNO_KEY_NAME in the gnokey keybase at $(resolved_key_home); create it with 'gnokey add'"
  DEPLOYER="$address"
  info "deployer" "$address"

  balance="$(query_data "bank/balances/$address" | tr -d '"')"
  info "balance" "${balance:-none}"
  [ -n "$balance" ] || die "the deployer has no funds on $CHAIN_ID; fund $address from the faucet first"

  if [ "$PUBLISH" -eq 1 ]; then
    if realm_exists; then
      die "$PKGPATH is already published on $CHAIN_ID; rerun with --skip-publish to seal it, or set GNO_PKGPATH"
    fi
    namespace="$(namespace_of "$PKGPATH")"
    authorized="$(query_data vm/qeval "gno.land/r/sys/names.IsAuthorizedAddressForNamespace(address(\"$address\"), \"$namespace\")")"
    case "$authorized" in
      "(true bool)") info "namespace" "$namespace: $address may deploy here" ;;
      "(false bool)")
        die "$address may not deploy under the namespace '$namespace' on $CHAIN_ID.
       Register it first (docs/DEPLOY.md, step 3):
         gnokey maketx call -pkgpath gno.land/r/sys/namereg/v0 -func Register -args $namespace ... \"\$GNO_KEY_NAME\"
       or deploy under your own address:
         GNO_PKGPATH=gno.land/r/$address/suiteseal scripts/deploy.sh"
        ;;
      *) info "namespace" "could not query r/sys/names; the node will decide" ;;
    esac
  else
    realm_exists || die "--skip-publish was given but $PKGPATH is not published on $CHAIN_ID"
    info "realm" "$PKGPATH is published"
  fi
}

run_gnokey() {
  local label="$1" log="$WORKDIR/$1.log"
  shift
  if ! "$@" 2>&1 | tee "$log"; then
    die "the $label transaction failed; see the gnokey output above"
  fi
  grep -q '^OK!' "$log" || die "the $label transaction did not report OK!"
  LAST_TX_HASH="$(sed -n 's/^TX HASH: *//p' "$log" | tail -n 1)"
  LAST_GAS_USED="$(sed -n 's/^GAS USED: *//p' "$log" | tail -n 1)"
  LAST_HEIGHT="$(sed -n 's/^HEIGHT: *//p' "$log" | tail -n 1)"
}

web_link() {
  local host
  host="$(echo "$REMOTE" | sed -n 's#^[a-z]*://rpc\.\([^:/]*\).*#\1#p')"
  [ -n "$host" ] || return 0
  echo "https://$host/${PKGPATH#*/}${1:+:$1}"
}

report_stage() {
  "$PYTHON" - "$1" 2>/dev/null <<'EOF' || echo none
import json
import sys

try:
    report = json.load(open(sys.argv[1], encoding="utf-8"))
except (OSError, ValueError):
    print("none")
else:
    print((report.get("tests") or {}).get("stage") or "none")
EOF
}

self_check() {
  local report="$WORKDIR/self-check.json" line attempt stage
  for attempt in $(seq 1 "$SELF_CHECK_ATTEMPTS"); do
    info "running" "python3 tool/suiteseal.py check --pkgpath $PKGPATH (attempt $attempt of $SELF_CHECK_ATTEMPTS)"
    if "$PYTHON" tool/suiteseal.py check --pkgpath "$PKGPATH" --registry "$PKGPATH" --remote "$REMOTE" --chain-id "$CHAIN_ID" --note "$NOTE" --json >"$report"; then
      break
    fi
    stage="$(report_stage "$report")"
    if [ "$stage" = "test" ]; then
      "$PYTHON" -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["tests"], indent=2))' "$report" >&2 2>/dev/null || true
      die "the published realm's tests failed when re-run from the chain; it was published but not sealed"
    fi
    if [ "$attempt" -eq "$SELF_CHECK_ATTEMPTS" ]; then
      die "the node did not serve the published realm after $SELF_CHECK_ATTEMPTS attempts; it was published but not sealed.
       Rerun once it is readable: scripts/deploy.sh --skip-publish"
    fi
    info "waiting" "the node does not serve the new realm yet (stage: $stage); retrying in ${SELF_CHECK_DELAY}s"
    sleep "$SELF_CHECK_DELAY"
  done
  SELF=()
  while IFS= read -r line; do SELF+=("$line"); done < <("$PYTHON" - "$report" <<'EOF'
import json
import sys

report = json.load(open(sys.argv[1], encoding="utf-8"))
action = report["action"]
print(report["source_hash"])
print(report["tests"]["passed"])
print(report["file_count"])
print(report["toolchain"])
print(action["kind"])
print(action.get("seal_id") or "")
EOF
  )
  SOURCE_HASH="${SELF[0]}"
  CHAIN_TEST_COUNT="${SELF[1]}"
  FILE_COUNT="${SELF[2]}"
  TOOLCHAIN="${SELF[3]}"
  info "source hash" "$SOURCE_HASH"
  info "tests" "$CHAIN_TEST_COUNT passed on the chain's copy ($FILE_COUNT files, $TOOLCHAIN)"
  case "${SELF[4]}" in
    seal) ;;
    confirm) die "this source is already sealed as seal #${SELF[5]}; nothing to do" ;;
    *) die "the checker planned '${SELF[4]}' instead of a seal; see python3 tool/suiteseal.py check --pkgpath $PKGPATH" ;;
  esac
}

lookup_seal_id() {
  "$PYTHON" - "$PKGPATH" "$REMOTE" "$SOURCE_HASH" <<'EOF'
import sys
sys.path.insert(0, "tool")
import suiteseal

pkgpath, remote, digest = sys.argv[1:]
network = suiteseal.Network(remote, "", pkgpath)
try:
    state = suiteseal.fetch_registry_state(network, pkgpath) or {}
except suiteseal.QueryError:
    state = {}
print(next((seal["id"] for seal in state.get("seals", []) if seal.get("source_hash") == digest), ""))
EOF
}

write_deployment_record() {
  "$PYTHON" - "attestations/deployment.json" "$CHAIN_ID" "$REMOTE" "$PKGPATH" "$(web_link)" "$DEPLOYER" \
    "$PUBLISH_TX_HASH" "$PUBLISH_GAS_USED" "$PUBLISH_HEIGHT" \
    "$SEAL_TX_HASH" "$SEAL_GAS_USED" "$SEAL_HEIGHT" "$SEAL_ID" \
    "$SOURCE_HASH" "$CHAIN_TEST_COUNT" "$FILE_COUNT" "$TOOLCHAIN" "$HOMEPAGE_TX_HASH" <<'EOF'
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

keys = [
    "chain_id", "remote", "pkgpath", "web", "deployer",
    "publish_tx_hash", "publish_gas_used", "publish_height",
    "seal_tx_hash", "seal_gas_used", "seal_height", "seal_id",
    "source_hash", "test_count", "file_count", "toolchain", "homepage_tx_hash",
]
target = Path(sys.argv[1])
record = json.loads(target.read_text(encoding="utf-8")) if target.is_file() else {}
for key, value in zip(keys, sys.argv[2:]):
    if value:
        record[key] = value
record["recorded_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(record, indent=2, sort_keys=True) + "\n", encoding="utf-8")
EOF
}

print_summary() {
  step "SuiteSeal · deployed"
  info "network" "$CHAIN_ID via $REMOTE"
  info "realm" "$PKGPATH"
  if [ -n "$(web_link)" ]; then info "gnoweb" "$(web_link)"; fi
  if [ -n "$PUBLISH_TX_HASH" ]; then info "publish tx" "$PUBLISH_TX_HASH (gas used $PUBLISH_GAS_USED, height $PUBLISH_HEIGHT)"; fi
  if [ -n "$SEAL_TX_HASH" ]; then
    info "seal tx" "$SEAL_TX_HASH (gas used $SEAL_GAS_USED, height $SEAL_HEIGHT)"
    info "self-seal" "seal #${SEAL_ID:-?} · $CHAIN_TEST_COUNT tests · $SOURCE_HASH"
    if [ -n "$SEAL_ID" ] && [ -n "$(web_link)" ]; then info "seal page" "$(web_link "seal/$SEAL_ID")"; fi
  fi
  info "record" "attestations/deployment.json"
  info "verify" "scripts/verify-onchain.sh"
}

dry_run() {
  step "2/4 publish the realm (not run: --dry-run)"
  if [ "$PUBLISH" -eq 1 ]; then show_command "${PUBLISH_COMMAND[@]}"; else info "skipped" "--skip-publish"; fi
  if [ "$SEAL" -eq 1 ]; then
    step "3/4 re-run the tests against the chain's copy (not run: --dry-run)"
    printf '  %s\n' "python3 tool/suiteseal.py check --pkgpath $PKGPATH --registry $PKGPATH --json"
    step "4/4 seal the registry with its own result (not run: --dry-run)"
    compose_call Seal "$PKGPATH" "<source hash of the chain copy>" "<toolchain>" "<tests passed>" "<file count>" "$NOTE"
    show_command "${CALL_COMMAND[@]}"
  fi
  if [ -n "$HOMEPAGE" ]; then
    step "web app link (not run: --dry-run)"
    compose_call SetHomepage "$HOMEPAGE"
    show_command "${CALL_COMMAND[@]}"
  fi
  printf '\n  gas values are defaults that no transaction has confirmed yet; run --estimate to measure the publish call\n'
}

main() {
  parse_flags "$@"
  require_key_name
  require_keybase_outside_repo
  require_package_name_matches_path

  step "SuiteSeal · deploy ($MODE)"
  info "network" "$CHAIN_ID via $REMOTE"
  info "realm" "$PKGPATH"
  info "key" "the gnokey key named by \$GNO_KEY_NAME (value not shown)"

  step "1/4 realm tests"
  run_local_tests
  compose_publish

  if [ "$MODE" = "dry-run" ]; then
    dry_run
    return
  fi

  step "preflight"
  preflight

  PUBLISH_TX_HASH=""
  PUBLISH_GAS_USED=""
  PUBLISH_HEIGHT=""
  if [ "$PUBLISH" -eq 1 ]; then
    step "2/4 publish the realm"
    show_command "${PUBLISH_COMMAND[@]}"
    run_gnokey publish "${PUBLISH_COMMAND[@]}"
    PUBLISH_TX_HASH="$LAST_TX_HASH"
    PUBLISH_GAS_USED="$LAST_GAS_USED"
    PUBLISH_HEIGHT="$LAST_HEIGHT"
  else
    step "2/4 publish the realm (skipped: --skip-publish)"
  fi

  if [ "$MODE" = "estimate" ]; then
    printf '\n  simulation only; nothing was broadcast. Use GAS USED above, plus a margin, as GNO_ADDPKG_GAS_WANTED\n'
    return
  fi

  SOURCE_HASH=""
  CHAIN_TEST_COUNT=""
  FILE_COUNT=""
  TOOLCHAIN=""
  SEAL_TX_HASH=""
  SEAL_GAS_USED=""
  SEAL_HEIGHT=""
  SEAL_ID=""
  HOMEPAGE_TX_HASH=""
  if [ "$SEAL" -eq 1 ]; then
    step "3/4 re-run the tests against the chain's copy"
    self_check
    step "4/4 seal the registry with its own result"
    compose_call Seal "$PKGPATH" "$SOURCE_HASH" "$TOOLCHAIN" "$CHAIN_TEST_COUNT" "$FILE_COUNT" "$NOTE"
    show_command "${CALL_COMMAND[@]}"
    run_gnokey seal "${CALL_COMMAND[@]}"
    SEAL_TX_HASH="$LAST_TX_HASH"
    SEAL_GAS_USED="$LAST_GAS_USED"
    SEAL_HEIGHT="$LAST_HEIGHT"
    SEAL_ID="$(lookup_seal_id)"
  else
    step "3/4 and 4/4 seal (skipped: --skip-seal)"
  fi

  if [ -n "$HOMEPAGE" ]; then
    step "web app link"
    compose_call SetHomepage "$HOMEPAGE"
    show_command "${CALL_COMMAND[@]}"
    run_gnokey homepage "${CALL_COMMAND[@]}"
    HOMEPAGE_TX_HASH="$LAST_TX_HASH"
  fi

  write_deployment_record
  print_summary
}

main "$@"
