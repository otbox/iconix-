#!/usr/bin/env bash
# Roda NO SERVIDOR. O job `deploy` do .gitlab-ci.yml envia este arquivo por
#   ssh usuario@host "bash -s -- ARGS" < scripts/deploy-remote.sh
# Também roda localmente, para testar, apontando DEPLOY_PATH para uma pasta
# com um docker-compose.yml.
#
# Ordem (qualquer falha para o script e deixa os containers atuais no ar,
# exceto a partir do passo 4):
#   1. carrega as imagens enviadas pelo job
#   2. backup do banco (pg_dump)
#   3. aplica as migrations pendentes com a imagem NOVA (antes, se pedido,
#      marca a Baseline como aplicada: docs/runbook-migrations-producao.md)
#   4. recria os serviços com a imagem nova
#   5. confere que o backend respondeu
#
# O backend antigo continua atendendo durante o passo 3: as migrations têm de
# ser compatíveis com o código anterior (adicionar antes, remover depois).
#
# Argumentos: DEPLOY_PATH IMAGE_PREFIX IMAGE_TAG [BACKEND_SERVICE] [DB_SERVICE]
#             [RUN_BASELINE] (1 = roda o baseline antes das migrations)
set -euo pipefail
umask 077

# Tudo fica dentro de main(), chamada só na última linha: o job manda este
# arquivo pela entrada padrão (bash -s), e o bash precisa ler o script inteiro
# antes de rodar o primeiro comando. Sem isso, um comando que lê a entrada
# padrão (docker compose exec/run) consome o resto do script, o bash chega ao
# fim do arquivo e sai com 0 depois do backup, sem migrations nem containers
# novos (o deploy fica verde e o servidor segue na versão anterior).
main() {

DEPLOY_PATH=${1:?DEPLOY_PATH}
IMAGE_PREFIX=${2:?IMAGE_PREFIX}
IMAGE_TAG=${3:?IMAGE_TAG}
BACKEND_SERVICE=${4:-backend}
DB_SERVICE=${5:-db}
RUN_BASELINE=${6:-0}
KEEP_BACKUPS=${KEEP_BACKUPS:-7}

cd "$DEPLOY_PATH"

echo "==> 1/5 carregando as imagens"
for app in backend catalog erp; do
  docker load -i "images/${app}.tar.gz"
  docker tag "${IMAGE_PREFIX}/${app}:${IMAGE_TAG}" "${IMAGE_PREFIX}/${app}:latest"
done
rm -f images/*.tar.gz

# Aponta o compose para as imagens carregadas acima (sem isso ele usa o
# REGISTRY_IMAGE do .env do servidor e tenta baixar do registry) e fixa a tag
# desta pipeline.
export REGISTRY_IMAGE="${IMAGE_PREFIX}"
export IMAGE_TAG

echo "==> 2/5 backup do banco"
mkdir -p backups
chmod 700 backups
backup="backups/pre-deploy-${IMAGE_TAG}-$(date +%Y%m%d-%H%M%S).dump"
docker compose up -d "$DB_SERVICE" </dev/null
# Espera o banco aceitar conexões. Por TCP (-h): num volume novo o Postgres
# sobe antes um servidor temporário que só atende por socket e depois reinicia.
for _ in $(seq 1 30); do
  if docker compose exec -T "$DB_SERVICE" sh -c \
    'pg_isready -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' </dev/null >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
# As variáveis expandem DENTRO do container (aspas simples), onde o Postgres
# as recebeu do compose.
if ! docker compose exec -T "$DB_SERVICE" sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' \
  </dev/null >"$backup" || [ ! -s "$backup" ]; then
  rm -f "$backup"
  echo "ERRO: o backup falhou. Nada foi alterado." >&2
  exit 1
fi
echo "backup: $backup ($(du -h "$backup" | cut -f1))"
# Mantém só os últimos KEEP_BACKUPS (o nome tem data, então ordena por nome).
# shellcheck disable=SC2012
ls -1 backups/pre-deploy-*.dump | sort -r | tail -n +"$((KEEP_BACKUPS + 1))" | xargs -r rm -f

echo "==> 3/5 migrations"
# Baseline (uma vez só, no banco criado pelo synchronize, antes das
# migrations): marca a Baseline como aplicada sem executá-la. Recusa banco sem
# a tabela products e não faz nada se a Baseline já consta. Roda depois do
# backup do passo 2.
if [ "$RUN_BASELINE" = "1" ]; then
  echo "baseline: marcando a Baseline como aplicada"
  docker compose run --rm "$BACKEND_SERVICE" node dist/database/baseline.js </dev/null
fi
# Se falhar aqui, os containers antigos seguem no ar e o banco volta ao estado
# anterior (cada migration roda em transação). Em banco criado antes das
# migrations, falha com "already exists" até o baseline ser aplicado
# (docs/runbook-migrations-producao.md).
docker compose run --rm "$BACKEND_SERVICE" \
  node node_modules/typeorm/cli.js migration:run \
  --dataSource dist/database/data-source.js </dev/null

echo "==> 4/5 recriando os serviços"
docker compose up -d </dev/null
docker image prune -f

echo "==> 5/5 conferindo o backend"
for _ in $(seq 1 30); do
  if docker compose exec -T "$BACKEND_SERVICE" node -e \
    'fetch("http://localhost:" + (process.env.PORT || 3000) + "/").then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))' \
    </dev/null >/dev/null 2>&1; then
    echo "backend respondeu. Deploy concluído (${IMAGE_TAG})."
    exit 0
  fi
  sleep 2
done

echo "ERRO: o backend não respondeu em 60s. Últimos logs:" >&2
docker compose logs --tail 60 "$BACKEND_SERVICE" >&2
echo "Os containers novos continuam no ar. O backup anterior ao deploy: $backup" >&2
exit 1
}

main "$@"
