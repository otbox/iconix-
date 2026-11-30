import { execSync } from 'node:child_process';

// O app não sincroniza mais o schema (synchronize: false): antes dos testes o
// banco recebe as migrations, pelo mesmo caminho do dev e do deploy. Já
// aplicadas, o comando não faz nada.
export default function setup(): void {
  execSync('pnpm migration:run', { stdio: 'inherit' });
}
