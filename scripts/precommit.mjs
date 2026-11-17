#!/usr/bin/env node
// Hook de pre-commit nativo (git core.hooksPath, sem husky/lint-staged).
// Roda só nos arquivos staged: bloqueia segredos óbvios e checa lint/formatação
// usando as mesmas ferramentas já configuradas nos apps (oxlint) e na raiz (Prettier).
import { execFileSync, execSync } from 'node:child_process';

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', ...options });
}

// No Windows o pnpm é `pnpm.cmd`, e o Node só roda `.cmd` por um shell; por
// isso a linha vai montada, com cada argumento entre aspas (pastas com espaço).
function runPnpm(args) {
  if (process.platform !== 'win32') return run('pnpm', args);
  const quoted = args.map((arg) => `"${arg.replaceAll('"', '""')}"`);
  return execSync(`pnpm ${quoted.join(' ')}`, { encoding: 'utf8' });
}

// O cmd do Windows não aceita linha com mais de 8191 caracteres: num commit
// com muitos arquivos (ex.: um merge), eles vão em lotes.
const MAX_FILES_CHARS = 6000;

function inBatches(files) {
  const batches = [];
  let batch = [];
  let size = 0;
  for (const file of files) {
    if (batch.length > 0 && size + file.length + 3 > MAX_FILES_CHARS) {
      batches.push(batch);
      batch = [];
      size = 0;
    }
    batch.push(file);
    size += file.length + 3;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

// Roda o comando em cada lote de arquivos; o primeiro que falhar interrompe.
function runPnpmOnFiles(args, files) {
  for (const batch of inBatches(files)) runPnpm([...args, ...batch]);
}

// Sem stdout (ex.: o comando nem rodou), mostra o erro em vez de "undefined".
function outputOf(err) {
  return err.stdout || err.stderr || err.message;
}

function getStagedFiles() {
  const out = run('git', [
    'diff',
    '--cached',
    '--name-only',
    '--diff-filter=ACM',
  ]);
  return out.split('\n').filter(Boolean);
}

const FORBIDDEN_FILENAME_PATTERNS = [
  /(^|\/)\.env$/,
  /(^|\/)\.env\.[^.]+$/,
  /\.pem$/,
  /\.key$/,
  /(^|\/)id_rsa$/,
  /(^|\/)id_ed25519$/,
  /(^|\/)credentials\.json$/,
];
const ALLOWED_ENV_FILENAME = /\.env\.example$/;

const SECRET_CONTENT_PATTERNS = [
  { name: 'chave de acesso AWS', regex: /AKIA[0-9A-Z]{16}/ },
  {
    name: 'cabeçalho de chave privada',
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
  { name: 'token do GitHub', regex: /gh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: 'token do Slack', regex: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  {
    name: 'possível segredo hardcoded',
    regex:
      /(?:password|secret|api[_-]?key|token)\s*[:=]\s*['"][^'"\s]{8,}['"]/i,
  },
];

const LINTABLE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const PRETTIER_EXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.json',
  '.jsonc',
  '.css',
  '.yml',
  '.yaml',
  '.html',
]);

function checkForbiddenFilenames(files) {
  const problems = [];
  for (const file of files) {
    if (ALLOWED_ENV_FILENAME.test(file)) continue;
    if (FORBIDDEN_FILENAME_PATTERNS.some((re) => re.test(file))) {
      problems.push(`  ${file} — nome de arquivo típico de segredo/credencial`);
    }
  }
  return problems;
}

function checkSecretContent(files) {
  const problems = [];
  for (const file of files) {
    let content;
    try {
      content = run('git', ['show', `:${file}`]);
    } catch {
      continue; // arquivo binário ou removido — pula
    }
    for (const { name, regex } of SECRET_CONTENT_PATTERNS) {
      const match = content.match(regex);
      if (match) {
        const line = content.slice(0, match.index).split('\n').length;
        problems.push(`  ${file}:${line} — ${name}`);
      }
    }
  }
  return problems;
}

function appForFile(file) {
  const match = file.match(/^apps\/([^/]+)\//);
  return match ? match[1] : null;
}

function checkLintAndFormat(files) {
  const problems = [];

  const prettierFiles = files.filter((f) =>
    PRETTIER_EXT.has(f.slice(f.lastIndexOf('.'))),
  );
  if (prettierFiles.length > 0) {
    try {
      runPnpmOnFiles(['exec', 'prettier', '--check'], prettierFiles);
    } catch (err) {
      problems.push('Formatação (Prettier) falhou:\n' + outputOf(err));
    }
  }

  const byApp = new Map();
  for (const file of files) {
    const ext = file.slice(file.lastIndexOf('.'));
    if (!LINTABLE_EXT.has(ext)) continue;
    const app = appForFile(file);
    if (!app) continue;
    const relative = file.replace(`apps/${app}/`, '');
    if (!byApp.has(app)) byApp.set(app, []);
    byApp.get(app).push(relative);
  }
  for (const [app, appFiles] of byApp) {
    try {
      runPnpmOnFiles(['--filter', app, 'exec', 'oxlint'], appFiles);
    } catch (err) {
      problems.push(`Lint (oxlint) falhou em apps/${app}:\n` + outputOf(err));
    }
  }

  return problems;
}

function main() {
  const files = getStagedFiles();
  if (files.length === 0) process.exit(0);

  const filenameProblems = checkForbiddenFilenames(files);
  if (filenameProblems.length > 0) {
    console.error(
      '\n✖ Commit bloqueado: arquivo(s) que parecem segredo/credencial:\n',
    );
    console.error(filenameProblems.join('\n'));
    console.error(
      '\nSe for intencional, remova do stage ou renomeie. Veja docs/guia-de-contribuicao.md §12.\n',
    );
    process.exit(1);
  }

  const secretProblems = checkSecretContent(files);
  if (secretProblems.length > 0) {
    console.error(
      '\n✖ Commit bloqueado: possível segredo no conteúdo dos arquivos staged:\n',
    );
    console.error(secretProblems.join('\n'));
    console.error(
      '\nRemova o segredo antes de commitar. Veja docs/guia-de-contribuicao.md §12.\n',
    );
    process.exit(1);
  }

  const qualityProblems = checkLintAndFormat(files);
  if (qualityProblems.length > 0) {
    console.error('\n✖ Commit bloqueado: lint/formatação com problemas:\n');
    console.error(qualityProblems.join('\n\n'));
    console.error(
      '\nRode `pnpm format` e/ou `pnpm lint` para corrigir, depois re-adicione os arquivos.\n',
    );
    process.exit(1);
  }

  process.exit(0);
}

main();
