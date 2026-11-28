# ADR-0006: Migrations do TypeORM no backend, sem `synchronize`

**Data:** 2026-11-23
**Status:** Aceito. Substitui o [ADR-0004](0004-typeorm-synchronize-provisorio.md) para o `apps/backend`. O `apps/pdv-local-api` (SQLite) segue no ADR-0004 até ser avaliado à parte.

## Contexto

O ADR-0004 aceitou `synchronize: true` fora de produção com prazo para trocar por migrations. O prazo venceu. O backend está em produção com um deploy automático a cada merge na `main`, e a imagem de produção roda com `NODE_ENV=production`, onde o TypeORM não cria nem altera nada. Resultado:

- uma entidade nova ou uma coluna nova chegava ao código de produção, mas não ao banco, e o backend caía no boot (a `qa` já tinha 3 tabelas novas e 4 colunas que a produção não tem);
- as mudanças de schema em produção dependiam de SQL manual (`migrate-pricing.sql`, `migrate-min-stock.sql`) rodado na hora certa por alguém, sem relação com o pipeline;
- fora de produção, o `synchronize` trata um rename de coluna como `DROP` mais `ADD` e apaga os dados dela.

## Decisão

1. O schema muda **só por migration** (`apps/backend/src/database/migrations`). O `synchronize` fica `false` em todos os ambientes.
2. **Quem muda uma entidade entrega a migration no mesmo MR.** O job `migrations` do CI falha se uma entidade divergir das migrations (`migration:check`) ou se o `down` de alguma não funcionar.
3. **Produção:** o job `deploy` faz backup (`pg_dump`), aplica as migrations pendentes com a imagem nova **antes** de trocar os containers e confere se o backend responde. Se a migration falhar, o backend atual continua no ar.
4. **Desenvolvimento:** o backend aplica as migrations pendentes ao subir (`NODE_ENV=development`). Em produção isso fica desligado (`DB_MIGRATIONS_RUN`).
5. A migration `Baseline` é o schema que a produção já tinha ao entrar as migrations. Bancos criados pelo `synchronize` a marcam como aplicada com `migration:baseline`, sem executá-la.
6. As migrations são compatíveis com o código anterior (adicionar antes, remover depois), porque o backend antigo atende durante a migration.

Detalhes operacionais: [runbook-migrations-producao.md](../runbook-migrations-producao.md).

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|---|---|
| Manter os SQL manuais em `scripts/` | Dependem de memória e de ordem em relação ao deploy automático; já deixaram a `qa` e a produção divergirem |
| `migrationsRun: true` no boot também em produção | Mais simples, mas a migration roda já com o container novo no lugar do antigo: se falhar, o serviço cai. O passo explícito no deploy falha antes de trocar os containers |
| `synchronize` só em dev e migrations em produção | Dev e produção passam a ter schemas gerados por caminhos diferentes, e a migration só seria testada no deploy |
| Rollback automático do deploy | Não reverte o schema nem os dados. Preferimos migrations compatíveis com o código anterior e backup antes de cada deploy |

## Consequências

**Positivas:**
- O schema de produção passa a ter histórico revisável e reversível.
- O deploy automático deixa de depender de passo manual para mudar o banco.
- Um MR que muda entidade sem migration é barrado pelo CI, não pela memória do revisor.

**Negativas / trade-offs:**
- Cada mudança de entidade exige gerar, revisar e testar uma migration.
- Dois MRs que geram migration a partir da mesma base conflitam: gere a migration depois do rebase na `qa`. O `migration:check` acusa o conflito.
- Bancos locais criados antes das migrations precisam ser recriados (`docker compose down -v`).
- O `down` não recupera dados apagados. A rede de segurança em produção é o backup do deploy.

**Pendências:**
- Rodar o baseline em produção no primeiro deploy (runbook, seção 2).
- Rodar os e2e no CI: precisam de um MinIO com bucket no job, além do Postgres.
- `apps/pdv-local-api`: avaliar migrations no SQLite antes da primeira distribuição do PDV a usuários reais (`synchronize: true` incondicional hoje).
