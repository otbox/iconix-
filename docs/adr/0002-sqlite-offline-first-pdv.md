# ADR-0002: SQLite para armazenamento offline no PDV

**Data:** 2026-09-22
**Status:** Aceito

## Contexto

O PDV precisa registrar transações de venda mesmo sem conectividade com o backend principal. Operadores de ponto de venda não podem depender de internet estável para fechar uma venda. Os dados precisam ser persistidos localmente e sincronizados com o backend quando a conexão for restabelecida.

## Decisão

Usar **SQLite** como banco de dados local do `pdv-local-api`, acessado via **TypeORM** (mesmo ORM já usado no backend), com o arquivo de banco em um caminho configurável via `LOCAL_DB_PATH`.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|---|---|
| IndexedDB | Roda no browser, não no processo Node do sidecar; acessível apenas pela UI, não pela API |
| PouchDB | Overhead desnecessário — o caso de uso é simples (registrar vendas localmente); sincronização CouchDB não é o modelo que o backend usa |
| Arquivo JSON | Sem transações, sem query, frágil sob escrita concorrente ou interrupção abrupta |
| LowDB | Mesmos problemas do arquivo JSON; sem garantias de integridade |

## Consequências

**Positivas:**
- Zero configuração para o usuário final — SQLite é um único arquivo, sem servidor separado
- TypeORM já está no stack do backend; mesma abstração de entidades e queries em ambos os lados
- Portável: o arquivo de banco pode ser copiado, inspecionado e restaurado facilmente
- Funciona completamente offline — o PDV não depende de rede para registrar vendas

**Negativas / trade-offs:**
- `better-sqlite3` (driver nativo do SQLite) usa addons nativos (`N-API`), o que impede o uso do recurso de single-executable-app do Node — exige a estratégia de sidecar descrita no ADR-0003
- SQLite não suporta múltiplas escritas concorrentes; aceitável pois o PDV é single-user por estação
- A lógica de sincronização (enviar vendas locais ao backend, receber atualizações de catálogo) ainda precisa ser projetada e implementada

**Pendências geradas:**
- Definir e implementar o contrato de sincronização entre `pdv-local-api` e `apps/backend`
- Substituir `synchronize: true` por migrations antes de qualquer deploy em produção (ver ADR-0004)
