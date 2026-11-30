// Envia a análise do monorepo para um SonarQube rodando na sua máquina.
//
// Usa o sonar-scanner via Docker (não precisa instalar Java nem o scanner).
// A configuração da análise fica em sonar-project.properties.
//
// Variáveis de ambiente:
//   SONAR_TOKEN     (obrigatória) token gerado no SonarQube local
//   SONAR_HOST_URL  (opcional) padrão: http://localhost:9100

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const hostUrl = process.env.SONAR_HOST_URL || 'http://localhost:9100';
const token = process.env.SONAR_TOKEN;

if (!token) {
  console.error(
    [
      'SONAR_TOKEN não definida.',
      'Gere o token no SonarQube (My Account -> Security) e rode:',
      '  SONAR_TOKEN=squ_... pnpm sonar:local',
    ].join('\n'),
  );
  process.exit(1);
}

// Usado pelo `pnpm sonar:local` para falhar antes de rodar os testes.
if (process.argv.includes('--check-token')) {
  console.log('SONAR_TOKEN definida.');
  process.exit(0);
}

const args = [
  'run',
  '--rm',
  // Permite que o container alcance o SonarQube em localhost (Linux).
  '--network',
  'host',
  // Roda com o seu usuário, para os arquivos gerados (.scannerwork) não
  // ficarem como root no repositório.
  '--user',
  `${process.getuid?.() ?? 1000}:${process.getgid?.() ?? 1000}`,
  // Sem valor: o docker lê do ambiente deste processo, para o token não
  // aparecer na lista de processos (ps).
  '-e',
  'SONAR_HOST_URL',
  '-e',
  'SONAR_TOKEN',
  // /tmp limpo e gravável a cada execução: o scanner usa /tmp para o diretório
  // de trabalho, e restos de execuções anteriores (de outro dono) travam a
  // análise.
  // exec: o scanner baixa um JRE para /tmp e precisa executá-lo.
  '--tmpfs',
  '/tmp:rw,exec,mode=1777',
  // Cache do scanner num lugar gravável pelo usuário (o padrão, em
  // /opt/sonar-scanner, só é gravável por root).
  '-e',
  'SONAR_USER_HOME=/tmp/sonar-home',
  '-v',
  `${root}:/usr/src`,
  '-w',
  '/usr/src',
  'sonarsource/sonar-scanner-cli:latest',
];

const result = spawnSync('docker', args, {
  stdio: 'inherit',
  env: { ...process.env, SONAR_HOST_URL: hostUrl, SONAR_TOKEN: token },
});

if (result.error) {
  console.error(`Não foi possível executar o docker: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
