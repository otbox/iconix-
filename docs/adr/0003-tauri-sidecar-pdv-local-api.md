# ADR-0003: Tauri com sidecar para empacotar a pdv-local-api no PDV

**Data:** 2026-09-22
**Status:** Aceito

## Contexto

O app PDV (React + Tauri) depende da `pdv-local-api` (NestJS + SQLite) para registrar vendas localmente. A `pdv-local-api` precisa estar disponível em `localhost:3001` sempre que o PDV estiver aberto, sem que o operador precise iniciar um processo separado manualmente. O app precisa ser distribuído como um único instalador para Windows e macOS.

## Decisão

Empacotar a `pdv-local-api` como um **sidecar do Tauri**: um processo filho gerenciado pelo runtime Rust do Tauri que sobe junto com o PDV e é encerrado quando o app fecha.

Como o recurso de single-executable-app do Node não suporta addons nativos (`better-sqlite3` usa `N-API`), o sidecar não pode ser um único binário compilado. A solução adotada:
- `apps/pdv/src-tauri/binaries/pdv-local-api-<target-triple>` — uma cópia renomeada do runtime do Node, seguindo a convenção de nomenclatura de sidecar do Tauri
- `apps/pdv/src-tauri/resources/pdv-local-api/` — `dist/` da API + `node_modules` plana sem symlinks (gerada via `npm install`, pois o copiador de recursos do Tauri não segue os symlinks do pnpm)

Ambos são gerados pelo script `apps/pdv/scripts/prepare-sidecar.sh`, acionado automaticamente em `pnpm tauri:dev` e `pnpm tauri:build`, e estão no `.gitignore`.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|---|---|
| Instruir o operador a iniciar a API manualmente | Experiência de usuário inaceitável; fonte de erros operacionais constantes |
| Reescrever a API em Rust (embutida no binário Tauri) | Custo de migração alto; toda a lógica de TypeORM/SQLite precisaria ser reescrita |
| Compilar a API com `pkg` ou `nexe` | Mesmos problemas com addons nativos; manutenção mais difícil e builds menos confiáveis |
| Electron em vez de Tauri | Bundle muito maior (inclui Chromium); Tauri já foi escolhido, e o modelo de sidecar resolve o problema |

## Consequências

**Positivas:**
- Operador abre um único app — sem processos manuais, sem dependências externas
- O Rust (`src-tauri/src/lib.rs`) gerencia o ciclo de vida do sidecar: sobe, encaminha stdout/stderr e encerra junto com o app
- A estratégia funciona em Windows e macOS sem alteração de código

**Negativas / trade-offs:**
- O sidecar carrega uma cópia completa do runtime do Node + `node_modules` — aumenta o tamanho do instalador consideravelmente
- A versão do Node é fixada em `.nvmrc`; builds com versões diferentes geram sidecars inconsistentes entre desenvolvedores
- `kill -9` no processo Tauri não pode ser interceptado — o sidecar vaza nesse cenário específico
- O script `prepare-sidecar.sh` precisa rodar em toda máquina que for buildar o PDV; binários gerados não podem ser compartilhados entre arquiteturas diferentes

**Pendências geradas:**
- Documentar o processo de setup do sidecar para novos desenvolvedores no guia de contribuição
