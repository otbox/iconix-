// Cria o .env de cada pacote a partir do .env.example, somente quando o .env
// ainda não existe. Nunca sobrescreve um .env já preenchido.
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const appsDir = join(root, 'apps');

const dirs = [
  root,
  ...readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(appsDir, entry.name)),
];

for (const dir of dirs) {
  const example = join(dir, '.env.example');
  const target = join(dir, '.env');
  if (!existsSync(example) || existsSync(target)) continue;
  copyFileSync(example, target);
  console.log(
    `[ensure-env] criado ${relative(root, target) || '.env'} a partir do .env.example`,
  );
}
