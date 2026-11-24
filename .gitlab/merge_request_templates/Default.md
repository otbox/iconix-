## Descrição
<!-- Descreva resumidamente o que foi feito ou o objetivo desta alteração -->

## Checklist de Desenvolvimento
- [ ] Código testado localmente
- [ ] Sem quebras de padrões de projeto

## Banco de dados (se alterou alguma entidade `*.entity.ts`)
- [ ] Não mexi em entidade
- [ ] Trouxe a migration (`pnpm migration:generate`, gerada depois do rebase na `qa`)
- [ ] Descrevi acima o que a migration faz e se o `down` reverte sem perder dados
- [ ] Testei `migration:run` e `migration:revert` localmente
- [ ] É compatível com o código anterior (adiciona antes, remove depois)

## Aprovações de Revisores (Mínimo: 2)
- [ ] Revisor 1:
- [ ] Revisor 2: