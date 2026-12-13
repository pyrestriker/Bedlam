#!/usr/bin/env bash
# Build the release archive for the Plasma 6 widget.
# The file name uses the version in metadata.json.

set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
widget="$root/plasma-widget/org.bedlam.clock"
version="$(sed -n 's/.*"Version": "\(.*\)".*/\1/p' "$widget/metadata.json")"

if [ -z "$version" ]; then
  echo "No version found in metadata.json" >&2
  exit 1
fi

out="$root/dist/bedlam-$version.tar.gz"
mkdir -p "$root/dist"

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
cp -a "$widget" "$stage/org.bedlam.clock"
cp "$root/public/sounds/CREDITS.md" "$stage/CREDITS.md"
cp "$root/LICENSE" "$stage/LICENSE"
tar -czf "$out" -C "$stage" "org.bedlam.clock" "CREDITS.md" "LICENSE"
echo "$out"
