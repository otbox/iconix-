import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import {
  BASELINE_MIGRATION_GLOB,
  buildConnectionOptions,
} from './database.config.js';

// Marca a migration Baseline como aplicada SEM executá-la. É para o banco que
// já tem o schema de antes das migrations (criado pelo synchronize, como o de
// produção): a Baseline recriaria tabelas que já existem e falharia.
//
// Roda uma vez por banco, antes do primeiro migration:run. Recusa-se a rodar
// em banco vazio (marcaria como pronto um schema que não existe) e é inócuo
// se a Baseline já consta como aplicada.
//
//   pnpm migration:baseline            (dev, a partir do código)
//   node dist/database/baseline.js     (produção, dentro da imagem)
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const dataSource = new DataSource({
  ...buildConnectionOptions(process.env),
  migrations: [BASELINE_MIGRATION_GLOB],
  synchronize: false,
});

async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    const [{ exists }] = await dataSource.query(
      `SELECT to_regclass('public.products') IS NOT NULL AS "exists"`,
    );
    if (!exists) {
      throw new Error(
        'O banco não tem o schema da Baseline (tabela products ausente). ' +
          'Em banco vazio, use migration:run.',
      );
    }

    // showMigrations() é true enquanto houver migration pendente (inclusive
    // quando a tabela migrations ainda não existe).
    if (!(await dataSource.showMigrations())) {
      console.log('Baseline já estava aplicada. Nada a fazer.');
      return;
    }

    await dataSource.runMigrations({ transaction: 'all', fake: true });
    console.log(
      'Baseline marcada como aplicada (nada foi executado no schema).',
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
