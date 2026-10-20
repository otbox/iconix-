# syntax=docker/dockerfile:1

# ===== Stage 1: build =====
# Contexto de build = RAIZ do repositorio (monorepo pnpm + turbo).
FROM node:24.18.0-slim AS build
WORKDIR /repo

RUN apt-get update \
  && apt-get install -y --no-install-recommends git python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@12.3.4 --activate

COPY . .

# Instala apenas as dependencias do catalog (evita baixar o Tauri do PDV).
RUN pnpm install --frozen-lockfile --filter catalog...

# Sem VITE_API_URL: o build de producao chama o backend pelo caminho
# relativo /backend (ver apps/catalog/src/services/backendBaseUrl.ts), que o
# nginx-gateway repassa para o backend. Assim tudo fica na mesma origem.
RUN pnpm --filter catalog build

# ===== Stage 2: runtime (nginx servindo estatico) =====
FROM nginx:stable-alpine AS runtime
COPY apps/catalog/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/catalog/dist /usr/share/nginx/html
EXPOSE 80
