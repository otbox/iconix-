// Junta o lcov.info de cada app (apps/*/coverage/lcov.info) num único arquivo
// em coverage-reports/lcov.info, que é o caminho lido pelo SonarQube
// (sonar.javascript.lcov.reportPaths em sonar-project.properties).
//
// Cada app grava os caminhos (SF:) relativos a si mesmo (ex.: SF:src/main.ts).
// Aqui eles viram relativos à raiz do monorepo (ex.: SF:apps/erp/src/main.ts),
// porque o Sonar resolve os caminhos a partir do projectBaseDir (a raiz).

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const appsDir = join(root, 'apps');
const outFile = join(root, 'coverage-reports', 'lcov.info');

const apps = readdirSync(appsDir).filter((app) =>
  existsSync(join(appsDir, app, 'coverage', 'lcov.info')),
);

if (apps.length === 0) {
  console.error(
    'Nenhum apps/*/coverage/lcov.info encontrado. Rode `pnpm test:cov` antes.',
  );
  process.exit(1);
}

const lines = [];
for (const app of apps) {
  const appDir = join(appsDir, app);
  const lcov = readFileSync(join(appDir, 'coverage', 'lcov.info'), 'utf8');

  for (const line of lcov.split('\n')) {
    if (!line.startsWith('SF:')) {
      lines.push(line);
      continue;
    }

    const file = line.slice('SF:'.length);
    const relToApp = isAbsolute(file) ? relative(appDir, file) : file;
    lines.push(`SF:apps/${app}/${relToApp.split('\\').join('/')}`);
  }
}

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, lines.join('\n'));

console.log(
  `lcov unificado (${apps.join(', ')}) -> ${relative(root, outFile)}`,
);
