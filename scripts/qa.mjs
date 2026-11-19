// Prepara o ambiente de QA inteiro e sobe os apps em modo dev:
//   1. cria os .env a partir dos .env.example (sem sobrescrever os existentes)
//   2. instala as dependências com pnpm
//   3. sobe os containers do docker-compose (Postgres e MinIO) e espera ficarem prontos
//   4. inicia o turbo run dev (ERP, Catalog, PDV, backend e pdv-local-api)
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    console.error(
      `\n[qa] falhou: ${command} ${args.join(' ')} (código ${result.status})`,
    );
    process.exit(result.status ?? 1);
  }
}

function assertDockerRunning() {
  const check = spawnSync('docker', ['info'], { stdio: 'ignore' });
  if (check.error || check.status !== 0) {
    console.error(
      '\n[qa] o Docker não está acessível. Inicie o Docker (ex.: `sudo systemctl start docker`) ' +
        'e confirme que seu usuário pode usá-lo sem sudo, então rode `pnpm qa` de novo.',
    );
    process.exit(1);
  }
}

// `docker compose ps --format json` imprime um array em versões novas e uma linha JSON por serviço nas antigas.
function parseComposePs(stdout) {
  const text = stdout.trim();
  if (!text) return [];
  if (text.startsWith('[')) return JSON.parse(text);
  return text.split('\n').map((line) => JSON.parse(line));
}

// Espera o compose ficar pronto. db e minio precisam estar rodando e saudáveis.
// minio-init e minio-policy são jobs que terminam: basta saírem com código 0.
function waitForStack(timeoutMs = 180_000) {
  const longRunning = ['db', 'minio'];
  const oneShot = ['minio-init', 'minio-policy'];
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const ps = spawnSync(
      'docker',
      ['compose', 'ps', '-a', '--format', 'json'],
      {
        cwd: root,
        encoding: 'utf8',
      },
    );
    const services = new Map(
      parseComposePs(ps.stdout ?? '').map((s) => [s.Service, s]),
    );

    const failed = [
      ...longRunning.filter((name) => services.get(name)?.State === 'exited'),
      ...oneShot.filter((name) => {
        const s = services.get(name);
        return s?.State === 'exited' && s.ExitCode !== 0;
      }),
    ];
    if (failed.length > 0) {
      console.error(
        `\n[qa] serviços com falha: ${failed.join(', ')}. Veja: docker compose logs ${failed.join(' ')}`,
      );
      process.exit(1);
    }

    const ready =
      longRunning.every((name) => {
        const s = services.get(name);
        return (
          s?.State === 'running' && (s.Health === '' || s.Health === 'healthy')
        );
      }) &&
      oneShot.every((name) => {
        const s = services.get(name);
        return s?.State === 'exited' && s.ExitCode === 0;
      });

    if (ready) {
      console.log(
        '[qa] containers prontos: db, minio, minio-init e minio-policy',
      );
      return;
    }
    spawnSync('sleep', ['3']);
  }

  console.error(
    '\n[qa] tempo esgotado esperando os containers. Veja: docker compose ps -a',
  );
  process.exit(1);
}

console.log('[qa] 1/4 preparando arquivos .env');
run('node', ['scripts/ensure-env.mjs']);

console.log('\n[qa] 2/4 instalando dependências');
run('pnpm', ['install']);

console.log('\n[qa] 3/4 subindo Postgres e MinIO via docker compose');
assertDockerRunning();
run('docker', ['compose', 'up', '-d']);
waitForStack();

console.log('\n[qa] 4/4 iniciando os apps (turbo run dev)');
const dev = spawn('pnpm', ['exec', 'turbo', 'run', 'dev'], {
  cwd: root,
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => dev.kill(signal));
}
dev.on('exit', (code) => process.exit(code ?? 0));
