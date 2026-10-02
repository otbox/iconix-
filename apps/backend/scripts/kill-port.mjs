// Roda antes do `dev` (hook `predev`) pra evitar o EADDRINUSE intermitente do
// watch mode do Nest: se um processo anterior ficou órfão segurando a porta
// (ex: Ctrl+C no `pnpm dev` da raiz não propagado a todos os filhos do
// turbo), libera a porta antes de subir o servidor de novo.
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
const DEFAULT_PORT = '3000';

function readPortFromEnvFile() {
  if (!existsSync(envPath)) return undefined;
  const match = readFileSync(envPath, 'utf8').match(/^PORT=(\d+)/m);
  return match?.[1];
}

const port = process.env.PORT ?? readPortFromEnvFile() ?? DEFAULT_PORT;

try {
  const pids = execSync(`lsof -ti tcp:${port}`, {
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim();

  if (pids) {
    execSync(`kill -9 ${pids.split('\n').join(' ')}`);
    console.log(
      `[predev] porta ${port} estava em uso — processo(s) ${pids.split('\n').join(', ')} finalizado(s).`,
    );
  }
} catch {
  // `lsof` sai com código != 0 quando não há processo na porta (ou não está
  // disponível, ex: Windows) — nada a fazer nesses casos.
}
