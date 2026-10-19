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

# Instala apenas as dependencias do erp (evita baixar o Tauri do PDV).
RUN pnpm install --frozen-lockfile --filter erp...

# O ERP e publicado sob o subpath /erp/, entao o Vite precisa gerar os assets
# com esse base. Sem VITE_API_URL o front chama o backend pelo caminho
# relativo /backend (ver apps/erp/src/infrastructure/api/backendApi.ts), que o
# nginx-gateway repassa para o backend. Mesma origem, sem CORS.
RUN pnpm --filter erp exec vite build --base=/erp/

# ===== Stage 2: runtime (nginx servindo estatico) =====
FROM nginx:stable-alpine AS runtime
COPY apps/erp/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/erp/dist /usr/share/nginx/html/erp
EXPOSE 80
