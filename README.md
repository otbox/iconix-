# iconix

Monorepo for the Iconix system: product/data management backend plus three frontends (PDV, ERP, catalog).

## Apps

- **Backend** — [apps/backend](apps/backend): NestJS + TypeScript. Main API for product/data management. Talks to Postgres (main database) and Google Cloud Storage (product image storage).
- **PDV** — [apps/pdv](apps/pdv): React + TypeScript + [Tauri](https://tauri.app/) desktop app. Point-of-sale terminal.
- **ERP** — [apps/erp](apps/erp): React + TypeScript (Vite) web app. Admin panel — create/manage products, view dashboards.
- **Catalog** — [apps/catalog](apps/catalog): React + TypeScript (Vite) web app. Customer-facing product catalog (browse products, prices, images, descriptions).

## Tooling

[pnpm workspaces](https://pnpm.io/workspaces) + [Turborepo](https://turborepo.com/) for task orchestration/caching across all apps.

## Prerequisites

- Node.js >= 20
- [pnpm](https://pnpm.io/) (enable via `corepack enable`)
- Rust toolchain (required to run/build the PDV Tauri desktop app) — see [Tauri prerequisites](https://tauri.app/start/prerequisites/)
- [Docker](https://docs.docker.com/get-docker/) + Docker Compose (for the local database)

## Database setup

The Postgres instance is provisioned via Docker Compose. It only starts a bare Postgres server — it does not create the application database or any tables (that's handled separately, e.g. via the backend's ORM/migrations).

1. Copy the example env file and adjust credentials if needed:

   ```sh
   cp .env.example .env
   ```

2. Start the database:

   ```sh
   docker compose up -d
   ```

3. Check it's healthy:

   ```sh
   docker compose ps
   ```

The instance is reachable at `localhost:${POSTGRES_PORT}` (default `5432`) using the credentials from `.env`. Data persists in a Docker volume (`postgres_data`) across restarts.

To stop it:

```sh
docker compose down       # keep data
docker compose down -v    # also delete the data volume
```

## Getting started

```sh
pnpm install
```

Run all apps in dev mode:

```sh
pnpm dev
```

Run a single app:

```sh
pnpm dev:backend    # Nest API with hot reload
pnpm dev:pdv        # PDV Vite dev server (browser)
pnpm dev:erp        # ERP Vite dev server (browser)
pnpm dev:catalog    # Catalog Vite dev server (browser)
```

To run the PDV as a native desktop window via Tauri (requires Rust):

```sh
pnpm tauri:dev
```

Build everything:

```sh
pnpm build
```

Build the PDV desktop bundle:

```sh
pnpm tauri:build
```

Lint / test:

```sh
pnpm lint
pnpm test
```

## Project structure

```
iconix/
├── apps/
│   ├── backend/    # NestJS API — products/data management, Postgres + GCS
│   ├── pdv/        # React + Tauri — point-of-sale desktop app
│   ├── erp/        # React (Vite) — admin panel / dashboards
│   └── catalog/    # React (Vite) — customer-facing product catalog
├── docker-compose.yml  # Postgres instance
├── .env.example
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```
