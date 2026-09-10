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
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```
