# ADR-0005: Google Cloud Storage para armazenamento de imagens de produtos

**Data:** 2026-09-22
**Status:** Aceito

## Contexto

O backend precisa armazenar e servir imagens de produtos (fotos, thumbnails) acessíveis tanto pelo ERP (para upload e gestão) quanto pelo catálogo (para exibição ao cliente). Armazenar imagens no banco de dados relacional (Postgres) é ineficiente para arquivos binários grandes. Servir imagens diretamente do servidor da API aumenta a carga de I/O e torna o backend stateful.

## Decisão

Usar **Google Cloud Storage (GCS)** como armazenamento de objetos para imagens de produtos. O backend faz upload para o GCS e retorna URLs públicas que o catálogo e o ERP consomem diretamente, sem passar pela API.

## Alternativas consideradas

| Alternativa | Por que foi descartada |
|---|---|
| Armazenar no Postgres (bytea / Large Objects) | Degradação de performance do banco; backups maiores; sem CDN nativa |
| Servir do sistema de arquivos do servidor | Torna o backend stateful; incompatível com múltiplas instâncias; sem CDN |
| AWS S3 | Funcionalmente equivalente ao GCS; GCS foi escolhido por alinhar com a infraestrutura de cloud do projeto |
| Cloudinary | Solução paga com valor agregado em transformações de imagem; overhead desnecessário para o estágio atual |

## Consequências

**Positivas:**
- Backend permanece stateless — imagens não transitam pela API após o upload
- URLs públicas do GCS são consumidas diretamente pelos frontends (catálogo, ERP)
- Escalabilidade e redundância gerenciadas pelo GCS
- CDN disponível nativamente via Cloud CDN se necessário no futuro

**Negativas / trade-offs:**
- Dependência de serviço externo pago — custos crescem com volume de armazenamento e transferência
- Setup local de desenvolvimento exige credenciais GCS ou uso de emulador (ex: `fake-gcs-server`)
- Ainda não implementado — a integração entre `apps/backend` e GCS é uma pendência da Sprint 1

**Pendências geradas:**
- Implementar o serviço de upload no `apps/backend` usando o SDK do GCS (`@google-cloud/storage`)
- Definir a política de nomes/paths dos objetos no bucket (ex: `products/{id}/cover.jpg`)
- Documentar como configurar credenciais GCS para desenvolvimento local
