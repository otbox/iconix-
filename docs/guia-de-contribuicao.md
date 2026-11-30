# Guia de qualidade do código

Este guia define boas práticas para manter a codebase **organizada, consistente, legível e fácil de manter**, além de estabelecer um fluxo de trabalho padronizado utilizando GitLab.

---

## 1. Nome de branches

As branches devem seguir um padrão que facilite identificar o objetivo da alteração.

Utilize um prefixo que descreva o tipo de trabalho:

* `feat` — nova funcionalidade
* `fix` — correção de bug
* `refactor` — refatoração
* `chore` — manutenção
* `docs` — documentação
* `test` — testes
* `hotfix` — correção urgente em produção

Formato:

```text
<prefixo>/<id-da-issue>
```

Exemplos:

```text
feat/issue-123
fix/issue-456
refactor/issue-789
docs/issue-101
```

Sempre que possível, a branch deve estar vinculada a uma **Issue do GitLab**.

Evite nomes genéricos como:

```text
development
changes
teste
minha-feature
branch-nova
```

---

## 2. Issues

Toda alteração relevante deve estar associada a uma **Issue** no GitLab.

Uma Issue deve deixar claro:

* qual problema precisa ser resolvido;
* qual é o objetivo da alteração;
* critérios de aceitação;
* informações relevantes para implementação.

A Issue deve representar **o problema ou necessidade**, enquanto a branch representa **a implementação dessa Issue**.

Exemplo:

```text
Issue #123
"Adicionar autenticação de usuários"

Branch:
feat/issue-123
```

---

## 3. Nome de variáveis

Evite nomes ambíguos ou excessivamente curtos.

Prefira nomes que expliquem claramente o que o dado representa.

Ruim:

```typescript
const d = 10;
const data = getData();
const x = users.filter(...);
```

Bom:

```typescript
const timeoutInSeconds = 10;
const customerData = getCustomerData();
const activeUsers = users.filter(...);
```

Evite abreviações desnecessárias e mantenha a nomenclatura consistente em toda a codebase.

Para valores booleanos, prefira nomes que expressem uma condição:

```typescript
const isActive = true;
const hasPermission = false;
const canEdit = true;
```

---

## 4. Nome de funções e métodos

Funções devem possuir nomes que deixem claro **qual ação executam**.

Prefira verbos:

```typescript
createUser();
fetchCustomerData();
calculateTotalPrice();
validatePayment();
```

Evite nomes genéricos:

```typescript
process();
handle();
execute();
data();
```

Uma função deve, preferencialmente, possuir uma responsabilidade clara.

---

## 5. Organização de arquivos e diretórios

Mantenha uma estrutura previsível e consistente.

Arquivos relacionados devem ficar próximos.

Evite criar abstrações ou diretórios apenas para "organizar" o código quando isso não trouxer um benefício real.

---

## 6. Responsabilidade única

Cada módulo, classe ou função deve possuir uma responsabilidade bem definida.

Evite concentrar em uma única função responsabilidades como:

* validação;
* acesso ao banco;
* transformação de dados;
* envio de notificações;
* geração de logs.

Quando necessário, divida essas responsabilidades em componentes menores e bem definidos.

---

## 7. Evite duplicação

Antes de implementar uma lógica, procure verificar se ela já existe na codebase.

Evite duplicar regras de negócio ou lógica complexa em diferentes partes da aplicação.

Entretanto, **não elimine toda duplicação automaticamente**. Uma abstração prematura pode aumentar a complexidade do código.

A abstração deve existir quando houver uma responsabilidade realmente compartilhada.

---

## 8. Comentários

Prefira código autoexplicativo.

Evite comentários que apenas descrevam o que o código já deixa evidente.

Ruim:

```typescript
// Check if the user is active
if (user.status === 1) {
    ...
}
```

Melhor:

```typescript
const isUserActive = user.status === ACTIVE_STATUS;

if (isUserActive) {
    ...
}
```

Utilize comentários para explicar:

* regras de negócio;
* decisões não óbvias;
* limitações externas;
* decisões arquiteturais;
* comportamentos que não podem ser deduzidos facilmente pelo código.

---

## 9. Constantes e valores mágicos

Evite valores sem significado espalhados pelo código.

Ruim:

```typescript
if (user.role === 3) {
    ...
}
```

Melhor:

```typescript
const ADMIN_ROLE = 3;

if (user.role === ADMIN_ROLE) {
    ...
}
```

O mesmo princípio vale para:

* timeouts;
* limites;
* códigos de status;
* URLs;
* configurações;
* valores relacionados a regras de negócio.

---

## 10. Tratamento de erros

Erros não devem ser ignorados silenciosamente.

Evite:

```typescript
try {
    await processPayment();
} catch {}
```

Prefira registrar informações relevantes e tratar o erro de acordo com o contexto:

```typescript
try {
    await processPayment();
} catch (error) {
    logger.error("Failed to process payment", { error });
    throw new PaymentProcessingError();
}
```

Não exponha informações sensíveis ou detalhes internos da aplicação para o usuário final.

---

## 11. Logs

Logs devem facilitar a investigação de problemas, especialmente em ambientes de homologação e produção.

Prefira logs estruturados e contextualizados:

```text
Failed to create order
userId=123
orderId=456
```

Evite mensagens genéricas:

```text
Something went wrong
```

Nunca registre informações sensíveis desnecessariamente, como:

* senhas;
* tokens;
* API keys;
* credenciais;
* informações pessoais sensíveis.

---

## 12. Configurações e secrets

Secrets nunca devem ser armazenados diretamente no código ou versionados no repositório.

Não faça commit de:

```text
.env
credentials
API keys
tokens
passwords
private keys
```

Utilize variáveis de ambiente e, quando apropriado, o **GitLab CI/CD Variables** para informações utilizadas pelos pipelines.

Exemplo:

```typescript
const databaseUrl = process.env.DATABASE_URL;
```

---

## 13. Formatação e lint

Utilize ferramentas automatizadas para manter o padrão de código.

Exemplos:

```text
ESLint
Prettier
Checkstyle
Spotless
```

A configuração dessas ferramentas deve estar versionada no projeto.

Sempre que possível, utilize o **GitLab CI/CD** para verificar automaticamente:

* formatação;
* lint;
* testes;
* build;
* outras regras de qualidade.

Discussões de estilo que podem ser resolvidas automaticamente por ferramentas não devem ocupar espaço no Merge Request.

---

## 14. Testes

Novas funcionalidades devem possuir testes adequados.

Correções de bugs devem, quando possível, incluir um teste que impeça a regressão do problema.

Os testes devem ser:

* independentes;
* previsíveis;
* legíveis;
* rápidos quando possível.

O objetivo não é simplesmente atingir uma porcentagem de cobertura, mas garantir que os comportamentos importantes estejam protegidos.

---

## 15. Commits

Commits devem representar alterações pequenas e logicamente relacionadas.

Evite:

```text
fix
changes
update
teste
asdf
```

Prefira mensagens que descrevam a alteração:

```text
feat(issue-id): add customer authentication
fix(issue-id): prevent duplicate order creation
refactor(issue-id): extract payment validation service
```

Evite misturar alterações não relacionadas no mesmo commit.

---

## 16. Merge Requests

Toda alteração destinada a uma branch compartilhada deve passar por um **Merge Request (MR)**.

Um MR deve:

* estar relacionado a uma Issue;
* possuir uma descrição clara;
* explicar o que foi alterado;
* explicar por que a alteração foi necessária;
* informar como testar;
* incluir evidências quando necessário;
* passar pelos pipelines obrigatórios.

Exemplo de fluxo:

```text
Issue
  ↓
Branch
  ↓
Commits
  ↓
Merge Request
  ↓
Pipeline CI/CD
  ↓
Code Review
  ↓
Merge
```

Evite Merge Requests que misturem diversas mudanças não relacionadas.

### Mudanças no schema do banco (migrations)

O schema do Postgres do backend muda **só por migration** (`apps/backend/src/database/migrations`). O TypeORM não sincroniza as tabelas em nenhum ambiente ([ADR-0006](adr/0006-migrations-typeorm.md)).

Quem altera uma entidade (`*.entity.ts`) entrega a migration no mesmo MR:

```bash
# na pasta apps/backend, com o Postgres local no ar
pnpm migration:generate src/database/migrations/NomeDaMudanca
pnpm migration:run      # aplica
pnpm migration:revert   # desfaz a última (confira o down)
```

No MR:

* inclua o arquivo gerado e revise o SQL: o gerador não entende rename (vira `DROP` mais `ADD` e apaga os dados) nem converte dados existentes, então esses casos são escritos à mão;
* na descrição, diga o que a migration faz e se ela é reversível (o que o `down` perde, se perder algo);
* gere a migration **depois** do rebase na `qa`; dois MRs que geram migration da mesma base conflitam;
* nunca edite uma migration que já foi mergeada: crie outra;
* a migration precisa funcionar com o código anterior, que continua atendendo durante o deploy: adicione antes, remova depois (tabela e exemplos no [runbook](runbook-migrations-producao.md#5-regra-para-escrever-migrations-adicionar-antes-remover-depois)).

O revisor confere o `up` e o `down`. O job `migrations` do CI aplica do zero, falha se uma entidade mudou sem migration e desfaz e reaplica tudo para provar o `down`. Em produção, o job `deploy` faz backup e aplica as pendentes antes de trocar os containers.

---

## 17. Code Review

O Code Review deve priorizar:

1. corretude;
2. segurança;
3. arquitetura;
4. legibilidade;
5. manutenibilidade;
6. performance, quando relevante;
7. estilo.

Comentários devem buscar melhorar o código e compartilhar conhecimento.

Evite bloquear um Merge Request por preferências pessoais que não tenham impacto real na qualidade da solução.

Quando uma decisão for uma regra do projeto, ela deve estar documentada neste guia ou em outra documentação oficial da codebase.

---

## 18. Pipelines do GitLab CI/CD

O pipeline deve automatizar as verificações necessárias antes do merge.

Exemplo:

```text
Build
  ↓
Lint
  ↓
Tests
  ↓
Quality Checks
  ↓
Deploy
```

O Merge Request não deve ser integrado quando houver falhas em jobs obrigatórios.

Sempre que possível, verificações importantes devem ser executadas automaticamente pelo GitLab CI/CD em vez de depender de execução manual.

---

## 19. Protected Branches

Branches importantes devem ser protegidas através das configurações do GitLab.

Exemplos:

```text
main
develop
release/*
```

Dependendo do fluxo adotado, pode ser necessário restringir:

* push direto;
* merge;
* force push;
* quem pode aprovar ou realizar o merge.

A branch `main`, especialmente, deve representar um estado estável da aplicação.

---

## 20. Merge

Antes de realizar o merge, o Merge Request deve:

* possuir as aprovações necessárias;
* possuir pipeline passando;
* resolver os comentários relevantes do review;
* atender aos critérios da Issue;
* não possuir conflitos pendentes.

Após o merge, a branch deve ser removida quando não houver motivo para mantê-la.

---

## 21. Code Owners

Para áreas críticas ou módulos com responsáveis definidos, considere utilizar o **CODEOWNERS** do GitLab.

Isso permite definir responsáveis por determinadas partes da codebase.

Exemplo:

```text
/backend/ @backend-team
/frontend/ @frontend-team
/infrastructure/ @devops-team
```

Dessa forma, alterações em determinadas áreas podem exigir aprovação das pessoas responsáveis.

---

## 22. Documentação

A documentação deve explicar aquilo que não é óbvio apenas olhando o código.

O projeto deve possuir, quando aplicável:

* instruções para executar localmente;
* configuração do ambiente;
* arquitetura;
* integrações externas;
* processos de deploy;
* variáveis necessárias;
* procedimentos operacionais;
* decisões arquiteturais relevantes.

A documentação deve ser atualizada junto com as mudanças que a impactam.

---

## 23. Pequenas mudanças incrementais

Prefira alterações pequenas e frequentes.

Evite acumular meses de alterações em uma única branch ou Merge Request.

Prefira:

```text
Issue → Branch → MR → Review → Merge
```

a:

```text
Branch de longa duração → centenas de commits → MR gigante
```

Mudar pouco por vez facilita:

* Code Review;
* identificação de problemas;
* resolução de conflitos;
* rollback;
* entendimento do histórico.

---

## 24. Histórico da codebase

O histórico do Git deve ser útil para entender a evolução do projeto.

Para isso:

* mantenha commits relacionados;
* evite commits sem significado;
* evite misturar refatorações com mudanças funcionais sem necessidade;
* associe commits e Merge Requests às Issues quando apropriado.

O histórico não deve ser tratado apenas como um registro técnico, mas também como uma fonte de contexto para futuras manutenções.

---

## 25. Princípio geral

Antes de adicionar código, pergunte:

> **"Qual é a forma mais simples de implementar isso mantendo o código fácil de entender, testar e modificar?"**

Uma codebase saudável não é necessariamente aquela que possui mais abstrações, padrões ou regras.

É aquela em que um desenvolvedor consegue:

* entender rapidamente o código existente;
* identificar onde uma mudança deve ser feita;
* realizar a alteração com segurança;
* validar a alteração automaticamente;
* revisar a mudança facilmente;
* prever seus possíveis impactos.

### Regra de ouro

> **Código deve ser escrito para humanos entenderem e máquinas executarem.**
