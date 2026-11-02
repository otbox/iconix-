# ADR-0001: Monorepo com pnpm workspaces + Turborepo

**Data:** 2026-09-22
**Status:** Aceito

## Contexto

O sistema Iconix é composto por cinco aplicações distintas (backend, pdv-local-api, PDV, ERP, catálogo) que compartilham convenções de código, configuração de lint/formatação e dependências de desenvolvimento. Gerenciar esses apps em repositórios separados implicaria duplicar configuração e dificultar mudanças transversais (ex: atualizar uma regra do oxlint em todos os apps de uma vez).

## Decisão

Usar um monorepo com **pnpm workspaces** para gerenciamento de dependências e **Turborepo** para orquestração e cache de tarefas entre apps.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|---|---|
| Repositórios separados | Duplicação de configuração de lint, formatação e CI; mudanças transversais exigem múltiplos MRs sincronizados |
| Nx | Mais poderoso, mas com curva de aprendizado e overhead de configuração desnecessários para o tamanho atual do projeto |
| Yarn workspaces + Lerna | pnpm é mais eficiente em disco (symlinks vs cópias); Turborepo tem cache remoto nativo e configuração mais simples que Lerna |

## Consequências

**Positivas:**
- Configuração de lint, formatação, CI e pre-commit centralizada na raiz — muda em um lugar, vale para todos
- `turbo run build/test/lint` detecta e roda só o que mudou, com cache local
- `pnpm install` na raiz instala dependências de todos os apps de uma vez

**Negativas / trade-offs:**
- O sidecar do PDV não pode usar symlinks da `node_modules` do pnpm — exige um `npm install` separado para gerar uma árvore plana e portável (ver ADR-0003)
- Desenvolvedores precisam entender a estrutura de workspaces antes de adicionar dependências (`pnpm --filter <app> add <pkg>`, não `pnpm add` na raiz)

**Pendências geradas:**
- Nenhuma
