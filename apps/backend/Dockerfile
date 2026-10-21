# syntax=docker/dockerfile:1

# ===== Stage 1: build =====
# Monorepo pnpm + turbo. O contexto de build e a RAIZ do repositorio
# (ver .gitlab-ci.yml), para que o lockfile e o workspace sejam visiveis.
FROM node:24.18.0-slim AS build
WORKDIR /repo

RUN apt-get update \
  && apt-get install -y --no-install-recommends git python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@12.3.4 --activate

COPY . .

# Instala apenas as dependencias do backend (evita baixar o Tauri do PDV).
RUN pnpm install --frozen-lockfile --filter backend...

# Compila o backend (nest build -> apps/backend/dist).
RUN pnpm --filter backend build

# Gera um pacote isolado so com as dependencias de producao do backend.
# O pnpm instala peers opcionais que o backend nao usa em runtime:
# better-sqlite3 (via typeorm, driver do PDV) e typescript (via
# @nestjs/swagger, so para o plugin de build). Remover os dois deixa a imagem
# ~50 MB menor, abaixo do limite de artefato do GitLab (ver .gitlab-ci.yml).
RUN pnpm --filter backend deploy --prod /app \
  && rm -rf /app/node_modules/.pnpm/better-sqlite3@* /app/node_modules/.pnpm/typescript@*

# ===== Stage 2: runtime =====
FROM node:24.18.0-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /repo/apps/backend/dist ./dist
COPY --from=build /repo/apps/backend/package.json ./package.json

EXPOSE 3000
# start:prod = node dist/main
CMD ["node", "dist/main"]
