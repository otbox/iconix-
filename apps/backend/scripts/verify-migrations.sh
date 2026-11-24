#!/usr/bin/env bash
# Confere as migrations contra um Postgres VAZIO (o do job do CI, ou um banco
# descartável local: aponte DB_NAME para ele). Falha se:
#   - alguma migration não aplica do zero;
#   - uma entidade mudou e falta a migration (o banco migrado diverge das
#     entidades);
#   - o down de alguma migration falha, ou o schema não volta a aplicar depois
#     de desfeito.
#
#   pnpm migration:verify
set -euo pipefail
cd "$(dirname "$0")/.."

DS=(--dataSource dist/database/data-source.js)
typeorm() { pnpm exec typeorm "$@" "${DS[@]}"; }

pnpm exec nest build

echo "==> 1/3 aplica as migrations do zero"
typeorm migration:run

echo "==> 2/3 as entidades batem com as migrations?"
if ! pnpm exec typeorm migration:generate src/database/migrations/check "${DS[@]}" --check; then
  echo >&2
  echo "ERRO: uma entidade mudou sem migration. Rode 'pnpm migration:generate src/database/migrations/<Nome>' e inclua o arquivo no commit." >&2
  exit 1
fi

echo "==> 3/3 desfaz todas as migrations e aplica de novo"
total=$(find src/database/migrations -name '*.ts' | wc -l | tr -d ' ')
for _ in $(seq "$total"); do
  typeorm migration:revert
done
typeorm migration:run

echo "Migrations ok ($total)."
