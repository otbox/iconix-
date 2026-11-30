import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { buildConnectionOptions, MIGRATIONS_GLOB } from './database.config.js';

// DataSource do CLI do TypeORM (scripts migration:* do package.json). O app
// não usa este arquivo: ele monta a conexão em app.module.ts, com as mesmas
// opções de conexão (database.config.ts).
//
// O CLI não lê o .env sozinho. Variáveis já definidas no ambiente (CI,
// container de produção) têm prioridade sobre as do arquivo.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default new DataSource({
  ...buildConnectionOptions(process.env),
  // Roda a partir de dist/ (os scripts compilam antes): o glob só casa .js.
  entities: [join(import.meta.dirname, '..', '**', '*.entity.js')],
  migrations: [MIGRATIONS_GLOB],
  synchronize: false,
});
