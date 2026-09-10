# iconix

Monorepo for the Iconix desktop application.

## Stack

- **Backend**: Node.js + TypeScript + [NestJS](https://nestjs.com/) — [apps/backend](apps/backend)
- **Frontend**: React + TypeScript + [Tauri](https://tauri.app/) (desktop) — [apps/frontend](apps/frontend)
- **Tooling**: [pnpm workspaces](https://pnpm.io/workspaces) + [Turborepo](https://turborepo.com/)

## Prerequisites

- Node.js >= 20
- [pnpm](https://pnpm.io/) (enable via `corepack enable`)
- Rust toolchain (required to run/build the Tauri desktop app) — see [Tauri prerequisites](https://tauri.app/start/prerequisites/)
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

Run both apps in dev mode:

```sh
pnpm dev
```

Run a single app:

```sh
pnpm dev:backend    # Nest API with hot reload
pnpm dev:frontend   # Vite dev server (browser)
```

To run the frontend as a native desktop window via Tauri (requires Rust):

```sh
pnpm --filter frontend tauri dev
```

Build everything:

```sh
pnpm build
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
│   ├── backend/    # NestJS API
│   └── frontend/   # React + Tauri desktop app
├── docker-compose.yml  # Postgres instance
├── .env.example
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```
