# ADR-0004: TypeORM synchronize:true provisório — migrar para migrations antes do prod

**Data:** 2026-09-22
**Status:** Substituído pelo [ADR-0006](0006-migrations-typeorm.md) no `apps/backend`. Segue valendo para o `apps/pdv-local-api` até ser avaliado.

## Contexto

Tanto o `apps/backend` (Postgres) quanto o `apps/pdv-local-api` (SQLite) usam TypeORM. Em desenvolvimento, o TypeORM oferece a opção `synchronize: true`, que cria e altera tabelas automaticamente com base nas entidades definidas no código. Isso elimina a necessidade de escrever migrations durante a fase inicial de desenvolvimento, quando o schema ainda muda com frequência.

## Decisão

Manter `synchronize: true` ativo em ambiente de desenvolvimento (`NODE_ENV !== 'production'`) **temporariamente**, enquanto o schema está sendo definido e nenhum dado real de produção existe. A opção **deve ser substituída por migrations antes de qualquer deploy em produção ou antes de adicionar dados que importem**.

## Alternativas consideradas

| Alternativa | Por que foi descartada neste momento |
|---|---|
| Migrations desde o início | Overhead significativo durante descoberta — cada iteração no schema exigiria gerar, revisar e rodar uma migration. Aceitável em sistemas maduros, prematuro agora |
| Manter `synchronize: true` permanentemente | Inaceitável em produção: qualquer alteração de entidade pode dropar colunas ou tabelas silenciosamente, causando perda de dados |

## Consequências

**Positivas:**
- Iteração rápida no schema durante a fase de descoberta e protótipo
- Sem overhead de migrations enquanto o modelo de dados ainda está sendo definido

**Negativas / trade-offs:**
- `synchronize: true` em produção é destrutivo — TypeORM pode dropar colunas ao remover campos de entidades
- Desenvolvedores novos podem não perceber que a configuração é provisória e assumir que é o padrão do projeto
- Não há histórico rastreável de evoluções do schema enquanto `synchronize` está ativo

**Pendências geradas:**
- Criar as primeiras migrations do `apps/backend` antes de qualquer deploy em produção ou staging com dados reais
- Criar as primeiras migrations do `apps/pdv-local-api` antes de distribuir o PDV para usuários reais
- Remover ou condicionar `synchronize: true` exclusivamente a `NODE_ENV=test` quando as migrations forem criadas
