#!/usr/bin/env bash
# Builds pdv-local-api and stages it as a Tauri sidecar for the PDV app:
# - resources/pdv-local-api: compiled JS + a flat, symlink-free node_modules
#   (Tauri's resource copier doesn't follow symlinks, so pnpm's linked
#   node_modules can't be used directly here — plain `npm install` gives us
#   a real, portable tree instead).
# - binaries/pdv-local-api-<target-triple>: a copy of the Node binary itself,
#   named per Tauri's sidecar convention. The app is started as
#   `<this binary> <resources>/dist/main.js`.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PDV_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PDV_DIR/../.." && pwd)"
API_DIR="$REPO_ROOT/apps/pdv-local-api"
RESOURCES_DIR="$PDV_DIR/src-tauri/resources/pdv-local-api"
BINARIES_DIR="$PDV_DIR/src-tauri/binaries"

TRIPLE=$(rustc -vV | grep host | cut -d' ' -f2)

echo "==> Building pdv-local-api"
pnpm --filter pdv-local-api build

echo "==> Staging sidecar resources at $RESOURCES_DIR"
rm -rf "$RESOURCES_DIR"
mkdir -p "$RESOURCES_DIR"
cp -R "$API_DIR/dist" "$RESOURCES_DIR/dist"
cp "$API_DIR/package.json" "$RESOURCES_DIR/package.json"
(cd "$RESOURCES_DIR" && npm install --omit=dev --legacy-peer-deps --no-audit --no-fund)

echo "==> Staging sidecar binary for target $TRIPLE"
mkdir -p "$BINARIES_DIR"
cp "$(command -v node)" "$BINARIES_DIR/pdv-local-api-$TRIPLE"
chmod +x "$BINARIES_DIR/pdv-local-api-$TRIPLE"

echo "==> Sidecar ready ($TRIPLE)"
