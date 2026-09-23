# Dependências do projeto

Além de **Node.js** (>= 20 — o repo usa `@types/node` ^24 e o CI roda em `node:24-slim`, então recomenda-se Node 24) e **pnpm** (`pnpm@12.3.4`, ativado via `corepack enable`), o repo tem mais 4 dependências de sistema, dependendo do que cada pessoa for rodar.

## 1. Docker + Docker Compose

Sobe o Postgres 17 e o MinIO (`docker-compose.yml`) usados pelo `apps/backend`. Não é necessário instalar Postgres nem configurar credenciais reais de GCP localmente — só o Docker.

O MinIO é um servidor de armazenamento de objetos S3-compatible usado como stand-in local do **Google Cloud Storage**, que é o que o backend vai usar em produção para as imagens de produto. Ele sobe junto com o Postgres via `docker compose up -d`; um serviço auxiliar (`minio-init`, imagem `quay.io/minio/mc`) roda uma vez na subida e cria automaticamente o bucket configurado em `MINIO_BUCKET`. Nota: as imagens oficiais do MinIO saíram do Docker Hub — o `docker-compose.yml` usa `quay.io/minio/minio` e `quay.io/minio/mc`.

## 2. Toolchain do Rust (só quem for rodar/buildar o PDV desktop)

`apps/pdv` é um app Tauri. Para `pnpm tauri:dev` / `pnpm tauri:build` funcionar é preciso:

- Rust + Cargo instalados (`rustc` precisa estar no `PATH` — [prepare-sidecar.sh](../apps/pdv/scripts/prepare-sidecar.sh#L19) usa `rustc -vV` para descobrir o target triple da máquina).
- As dependências de sistema do Tauri por SO (não é só o Rust): no Linux é `webkit2gtk`, `libayatana-appindicator`, `librsvg`, `build-essential`; no macOS é o Xcode Command Line Tools; no Windows é o WebView2 + Build Tools do MSVC. Lista oficial e atualizada: [tauri.app/start/prerequisites](https://tauri.app/start/prerequisites/).

Quem só mexe em `backend`, `erp`, `catalog` ou `pdv-local-api` **não precisa de Rust**.

## 3. npm (além do pnpm)

`prepare-sidecar.sh` faz um `npm install --omit=dev` puro dentro de `src-tauri/resources/pdv-local-api` (linha 29) para gerar uma `node_modules` "achatada", sem symlinks — o empacotador de recursos do Tauri não segue symlinks, e a `node_modules` normal do pnpm é toda baseada em links. Ou seja: quem builda o PDV desktop precisa ter `npm` disponível no PATH, não só `pnpm`.

## 4. Toolchain de compilação nativa (C/C++ + Python) — condicional

`pdv-local-api` depende de `better-sqlite3`, um addon nativo. O `pnpm-workspace.yaml` tem `allowBuilds: better-sqlite3: true`, liberando o script de build dele.

- Na prática, isso costuma baixar um binário pré-compilado (é por isso que o CI passa liso em `node:24-slim`, uma imagem sem `gcc`/`make`).
- Mas se não existir binário pré-compilado para sua plataforma/arquitetura (comum em Linux ARM, Node muito novo, etc.), o `pnpm install` vai tentar compilar do zero via `node-gyp`, e aí entra a exigência de: **Python 3**, **make** e um **compilador C/C++** (Xcode CLT no mac, `build-essential` no Linux, Visual Studio Build Tools no Windows).
- Isso acontece **duas vezes** para quem builda o PDV: uma no `pnpm install` da raiz, e outra dentro do `npm install` do `prepare-sidecar.sh`.

## Não é dependência hoje, mas vale saber

O backend ainda não tem, no código, um client de storage (nem para GCS, nem para o MinIO/S3 local) — só a infra provisionada no `docker-compose.yml` e as variáveis `MINIO_*` no `.env.example`. Integrar o backend de fato ao GCS (produção) e ao MinIO (dev, via SDK S3-compatible) é decisão em aberto, não bloqueia ninguém agora.

## Resumo por app

| App | Precisa além de Node/pnpm |
|---|---|
| `backend` | Docker (Postgres + MinIO) |
| `pdv-local-api` | Toolchain nativo (só se não houver prebuild do `better-sqlite3` para sua plataforma) |
| `pdv` (Tauri) | Rust + libs de sistema do Tauri, npm, toolchain nativo (mesmo motivo acima) |
| `erp` / `catalog` | Nada além de Node/pnpm |

Isso bate com o que o `README.md` já lista em "Pré-requisitos" (Node, pnpm, Rust, Docker) — o que este documento acrescenta é o porquê de cada um (via `prepare-sidecar.sh`, `pnpm-workspace.yaml` e `docker-compose.yml`) e o detalhe do `npm` + toolchain nativo, que não estavam explícitos no README.
