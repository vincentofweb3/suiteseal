#!/usr/bin/env bash
set -euo pipefail

VERSION="${GNO_VERSION:-v1.8.0}"
PINNED_SOURCE_VERSION="v1.8.0"
PINNED_SOURCE_SHA256="8c02780c3978303bb52c01bd93e0f4f112c990eb73a07de688a9ed0403a81b74"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_DIR="$ROOT/tools/bin"
GNOROOT_DIR="$ROOT/tools/gnoroot"
RELEASE_URL="https://github.com/gnolang/gno/releases/download/${VERSION}"
SOURCE_URL="https://codeload.github.com/gnolang/gno/tar.gz/refs/tags/${VERSION}"
TOOLS=(gno gnokey)

STAGING="$(mktemp -d)"
trap 'rm -rf "$STAGING"' EXIT

platform_suffix() {
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) echo "linux_amd64" ;;
    Linux-aarch64 | Linux-arm64) echo "linux_arm64" ;;
    Darwin-x86_64) echo "darwin_amd64" ;;
    Darwin-arm64) echo "darwin_arm64" ;;
    *)
      echo "unsupported platform $(uname -s)-$(uname -m)" >&2
      exit 1
      ;;
  esac
}

sha256_check() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c -
  else
    shasum -a 256 -c -
  fi
}

install_binaries() {
  local suffix tool asset expected_line
  suffix="$(platform_suffix)"
  curl -fsSL -o "$STAGING/CHECKSUMS.txt" "$RELEASE_URL/CHECKSUMS.txt"

  for tool in "${TOOLS[@]}"; do
    asset="${tool}_${suffix}"
    expected_line="$(grep -E "[[:space:]]\*?${asset}\$" "$STAGING/CHECKSUMS.txt" || true)"
    if [ -z "$expected_line" ]; then
      echo "CHECKSUMS.txt for ${VERSION} has no entry for ${asset}" >&2
      exit 1
    fi

    if [ -x "$BIN_DIR/$tool" ]; then
      cp "$BIN_DIR/$tool" "$STAGING/$asset"
      echo "checking the installed $tool against ${VERSION} CHECKSUMS.txt"
    else
      echo "downloading $asset ${VERSION}"
      curl -fsSL -o "$STAGING/$asset" "$RELEASE_URL/$asset"
    fi

    (cd "$STAGING" && echo "$expected_line" | sha256_check)

    if [ ! -x "$BIN_DIR/$tool" ]; then
      mkdir -p "$BIN_DIR"
      mv "$STAGING/$asset" "$BIN_DIR/$tool"
      chmod +x "$BIN_DIR/$tool"
      echo "installed $BIN_DIR/$tool"
    fi
  done
}

expected_source_sha256() {
  if [ -n "${GNO_SOURCE_SHA256:-}" ]; then
    echo "$GNO_SOURCE_SHA256"
  elif [ "$VERSION" = "$PINNED_SOURCE_VERSION" ]; then
    echo "$PINNED_SOURCE_SHA256"
  else
    echo "no pinned source checksum for ${VERSION}; set GNO_SOURCE_SHA256" >&2
    exit 1
  fi
}

install_gnoroot() {
  if [ -d "$GNOROOT_DIR/gnovm/stdlibs" ]; then
    echo "gno stdlibs already present at $GNOROOT_DIR"
    return
  fi

  local expected prefix partial
  expected="$(expected_source_sha256)"
  prefix="gno-${VERSION#v}"
  partial="$GNOROOT_DIR.partial"

  echo "downloading the gno ${VERSION} source tarball for GNOROOT"
  curl -fsSL -o "$STAGING/gno-source.tar.gz" "$SOURCE_URL"
  (cd "$STAGING" && echo "$expected  gno-source.tar.gz" | sha256_check)

  rm -rf "$partial"
  mkdir -p "$partial"
  tar -xzf "$STAGING/gno-source.tar.gz" -C "$partial" --strip-components=1 \
    "$prefix/gnovm/stdlibs" \
    "$prefix/gnovm/tests/stdlibs" \
    "$prefix/examples"
  mv "$partial" "$GNOROOT_DIR"
  echo "installed GNOROOT at $GNOROOT_DIR"
}

install_binaries
install_gnoroot

"$BIN_DIR/gno" version
echo "export GNOROOT=$GNOROOT_DIR"
