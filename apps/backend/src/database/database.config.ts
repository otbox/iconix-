import { extname, join } from 'node:path';

type Env = Record<string, string | undefined>;

// Opções de conexão que o app (app.module.ts) e o DataSource do CLI de
// migrations (data-source.ts) compartilham. As entidades ficam de fora: o app
// as carrega por autoLoadEntities e o CLI, por glob.
export function buildConnectionOptions(env: Env) {
  return {
    type: 'postgres' as const,
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USERNAME ?? 'iconix',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'postgres',
  };
}

// As migrations compiladas ficam em dist/database/migrations (.js); rodando
// direto do código-fonte (ex.: testes), em src/database/migrations (.ts).
// A extensão segue a deste arquivo para nunca casar os .d.ts do build.
export const MIGRATIONS_GLOB = join(
  import.meta.dirname,
  'migrations',
  `*${extname(import.meta.filename)}`,
);

// Só a migration Baseline (o schema que a produção já tinha quando as
// migrations entraram). Usada por baseline.ts.
export const BASELINE_MIGRATION_GLOB = join(
  import.meta.dirname,
  'migrations',
  `*-Baseline${extname(import.meta.filename)}`,
);

// Aplica as migrations pendentes quando o backend sobe. Só em desenvolvimento
// por padrão: em produção quem aplica é o passo explícito do deploy (ver
// docs/guia-de-contribuicao.md). DB_MIGRATIONS_RUN=true/false sobrescreve.
export function shouldRunMigrationsOnBoot(env: Env): boolean {
  if (env.DB_MIGRATIONS_RUN !== undefined) {
    return env.DB_MIGRATIONS_RUN === 'true';
  }
  return env.NODE_ENV === 'development';
}
