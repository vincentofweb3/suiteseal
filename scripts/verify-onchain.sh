#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PYTHON="${PYTHON:-python3}"
RECORD="${SUITESEAL_DEPLOYMENT:-attestations/deployment.json}"

usage() {
  cat <<'EOF'
Usage: scripts/verify-onchain.sh [package path]

Asks the deployed SuiteSeal registry what it knows about a package, downloads that
package's source from the chain, and shows whether each seal's source hash matches
what the chain serves right now. No key is needed.

With no argument it checks the registry's own self-seal. The registry path and the
node come from GNO_PKGPATH and GNO_REMOTE, else from attestations/deployment.json,
else from realm/gnomod.toml and the Onyx testnet RPC.

Exit status: 0 sealed and matching, 1 unsealed, disputed or not matching, 2 the query failed.
EOF
}

recorded() {
  [ -f "$RECORD" ] || return 0
  "$PYTHON" -c 'import json, sys; print(json.load(open(sys.argv[1])).get(sys.argv[2], ""))' "$RECORD" "$1"
}

case "${1:-}" in
  -h | --help)
    usage
    exit 0
    ;;
esac

REGISTRY="${GNO_PKGPATH:-$(recorded pkgpath)}"
REMOTE="${GNO_REMOTE:-$(recorded remote)}"
CHAIN_ID="${GNO_CHAIN_ID:-$(recorded chain_id)}"
arguments=(status --verify-source)
if [ -n "$REGISTRY" ]; then arguments+=(--registry "$REGISTRY"); fi
if [ -n "$REMOTE" ]; then arguments+=(--remote "$REMOTE"); fi
if [ -n "$CHAIN_ID" ]; then arguments+=(--chain-id "$CHAIN_ID"); fi

TARGET="${1:-}"
if [ -z "$TARGET" ]; then
  TARGET="${REGISTRY:-$(sed -n 's/^module *= *"\(.*\)"$/\1/p' realm/gnomod.toml)}"
fi
arguments+=(--pkgpath "$TARGET")

exec "$PYTHON" tool/suiteseal.py "${arguments[@]}"
