import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

const env = { ...process.env };
const isWsl =
  process.platform === 'linux' &&
  Boolean(process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP);

if (isWsl && !env.CARGO_TARGET_DIR) {
  const cacheDirectory = env.XDG_CACHE_HOME || join(homedir(), '.cache');
  env.CARGO_TARGET_DIR = join(cacheDirectory, 'iconix', 'erp-cargo-target');
  console.log(`[erp-desktop] Cargo target: ${env.CARGO_TARGET_DIR}`);
}

const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const child = spawn(
  command,
  [
    'exec',
    'concurrently',
    '-k',
    '-n',
    'api,erp-desktop',
    '-c',
    'blue,green',
    'pnpm --filter backend dev',
    'pnpm --filter erp tauri dev',
  ],
  { env, stdio: 'inherit' },
);

child.on('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exitCode = code ?? 1;
});
