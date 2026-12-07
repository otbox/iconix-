#!/usr/bin/env bash
# Builda o pdv-local-api e o prepara como sidecar do Tauri para o app PDV:
# - resources/pdv-local-api: JS compilado + uma node_modules plana, sem
#   symlinks (o copiador de recursos do Tauri não segue symlinks, então a
#   node_modules com links do pnpm não pode ser usada diretamente aqui —
#   um `npm install` puro nos dá uma árvore real e portável em vez disso).
# - binaries/pdv-local-api-<target-triple>: uma cópia do próprio binário do
#   Node, nomeada conforme a convenção de sidecar do Tauri. O app é
#   iniciado como `<este binário> <resources>/dist/main.js`.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PDV_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PDV_DIR/../.." && pwd)"
API_DIR="$REPO_ROOT/apps/pdv-local-api"
RESOURCES_DIR="$PDV_DIR/src-tauri/resources/pdv-local-api"
BINARIES_DIR="$PDV_DIR/src-tauri/binaries"

TRIPLE=$(rustc -vV | grep host | cut -d' ' -f2)

echo "==> Buildando o pdv-local-api"
pnpm --filter pdv-local-api build

echo "==> Preparando os recursos do sidecar em $RESOURCES_DIR"
rm -rf "$RESOURCES_DIR"
mkdir -p "$RESOURCES_DIR"
cp -R "$API_DIR/dist" "$RESOURCES_DIR/dist"
cp "$API_DIR/package.json" "$RESOURCES_DIR/package.json"
(cd "$RESOURCES_DIR" && npm install --omit=dev --legacy-peer-deps --no-audit --no-fund)

# O sidecar carrega um .env do próprio diretório (dotenv, em main.ts). A URL do
# backend vem do build (PDV_BACKEND_URL) ou da mesma VITE_API_URL que o front
# usa, para a janela e a sincronização apontarem para o mesmo servidor. Sem
# nenhuma das duas, fica o padrão de desenvolvimento da pdv-local-api.
echo "==> Configurando o backend do sidecar"
BACKEND_URL_VALUE="${PDV_BACKEND_URL:-${VITE_API_URL:-}}"
if [ -z "$BACKEND_URL_VALUE" ] && [ -f "$PDV_DIR/.env" ]; then
  BACKEND_URL_VALUE=$(sed -n 's/^[[:space:]]*VITE_API_URL[[:space:]]*=[[:space:]]*//p' "$PDV_DIR/.env" | tail -n 1 | sed 's/[[:space:]]*$//; s/^"//; s/"$//')
fi
BACKEND_URL_VALUE="${BACKEND_URL_VALUE:-http://localhost:3000}"
printf 'BACKEND_URL=%s\n' "$BACKEND_URL_VALUE" > "$RESOURCES_DIR/.env"
echo "    BACKEND_URL=$BACKEND_URL_VALUE"

echo "==> Preparando o binário do sidecar para o target $TRIPLE"
mkdir -p "$BINARIES_DIR"
# No Windows o executável precisa da extensão .exe para o Tauri encontrá-lo.
SIDECAR_EXT=""
case "$TRIPLE" in
  *windows*) SIDECAR_EXT=".exe" ;;
esac
cp "$(command -v node)" "$BINARIES_DIR/pdv-local-api-$TRIPLE$SIDECAR_EXT"
chmod +x "$BINARIES_DIR/pdv-local-api-$TRIPLE$SIDECAR_EXT"

echo "==> Sidecar pronto ($TRIPLE)"
