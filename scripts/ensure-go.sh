#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
version="$(awk '$1 == "go" { print $2; exit }' "$root/apps/cli/go.mod")"
dest="${ORCHARD_GO_HOME:-$HOME/.orchard-go}/$version"

if [ "${1:-}" = "--path" ]; then
  if [ -x "$dest/go/bin/go" ]; then printf '%s\n' "$dest/go/bin"; else printf '\n'; fi
  exit 0
fi

if command -v go >/dev/null 2>&1 || [ -x "$dest/go/bin/go" ]; then
  exit 0
fi

case "$(uname -m)" in
  x86_64) arch=amd64 ;;
  aarch64 | arm64) arch=arm64 ;;
  *) echo "ensure-go: unsupported architecture $(uname -m)" >&2; exit 1 ;;
esac

file="go${version}.linux-${arch}.tar.gz"
mkdir -p "$(dirname "$dest")"
tmp="$(mktemp -d "$(dirname "$dest")/.install.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT

curl -fsSL "https://go.dev/dl/?mode=json&include=all" -o "$tmp/releases.json"
expected="$(awk -v f="\"$file\"" '
  index($0, "\"filename\": " f) { found = 1; next }
  found && /"sha256":/ { gsub(/[^0-9a-f]/, "", $2); print $2; exit }
' "$tmp/releases.json")"
if [ "${#expected}" -ne 64 ]; then
  echo "ensure-go: no sha256 listed for $file" >&2
  exit 1
fi

curl -fsSL "https://go.dev/dl/$file" -o "$tmp/go.tgz"
actual="$(sha256sum "$tmp/go.tgz" | awk '{ print $1 }')"
if [ "$actual" != "$expected" ]; then
  echo "ensure-go: checksum mismatch for $file (expected $expected, got $actual)" >&2
  exit 1
fi

mkdir "$tmp/unpack"
tar -C "$tmp/unpack" -xzf "$tmp/go.tgz"
[ -x "$tmp/unpack/go/bin/go" ] || { echo "ensure-go: unpacked toolchain has no go binary" >&2; exit 1; }

mkdir -p "$dest"
if [ -e "$dest/go" ] && [ ! -x "$dest/go/bin/go" ]; then
  rm -rf "$dest/go"
fi
if ! mv "$tmp/unpack/go" "$dest/go" 2>/dev/null && [ ! -x "$dest/go/bin/go" ]; then
  echo "ensure-go: could not install into $dest" >&2
  exit 1
fi
