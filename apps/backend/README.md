<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Login do ERP

O módulo `src/auth` cuida do login do ERP:

- **Access token:** JWT de 15 minutos, enviado em `Authorization: Bearer`.
- **Refresh token:** valor aleatório de 7 dias, num cookie httpOnly (`iconix_refresh`, `SameSite=Strict`, `Path=/api/v1/auth`). O banco guarda só o sha256 dele, na tabela `refresh_tokens`.
- **Rotação:** cada `POST /api/v1/auth/refresh` revoga o token usado, grava qual token o substituiu (`replacedByTokenId`) e emite outro.
- **Tolerância de reuso (10 s):** duas abas renovando juntas chegam com o mesmo cookie. Um token trocado há até 10 segundos ainda rende uma sessão, desde que o substituto continue valendo (`REFRESH_TOKEN_REUSE_INTERVAL_MS`). Fora disso, ou com um token encerrado no logout, o reuso conta como cookie copiado, e todas as sessões do usuário são revogadas.
- **Senhas:** guardadas com `scrypt` (`node:crypto`), na tabela `users`.

| Rota                                                                                                                                                                           | Proteção                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `POST /api/v1/auth/login`, `/auth/refresh` e `/auth/logout`                                                                                                                    | Abertas (refresh e logout leem o cookie)        |
| `GET /api/v1/me`                                                                                                                                                               | `JwtAuthGuard`                                  |
| `POST`, `PATCH` e `DELETE /api/v1/products`, `POST /api/v1/products/:id/images`, `DELETE /api/v1/products/:id/images/:imageId`, `PUT` e `DELETE /api/v1/products/:id/promotion` e `POST`, `PATCH` e `DELETE /api/v1/categories` | `JwtAuthGuard`                                  |
| `GET /api/v1/sales`, `/sales/top-products` (histórico de vendas do ERP) e `/sales/summary` (painel de vendas)                                                                  | `JwtAuthGuard`                                  |
| `GET /api/v1/products`, `/categories`, `/catalog/*`, `POST /api/v1/sales`, `GET /api/v1/sales/:id` e `POST /api/v1/catalog/searches`                                           | Abertas: o PDV e o catálogo ainda não têm login |

Uma rota nova do ERP fica protegida com `@UseGuards(JwtAuthGuard)` e `@ApiBearerAuth()`, e o módulo dela importa o `AuthModule`. No Swagger (`/docs`), o botão "Authorize" recebe o `accessToken` do login.

Variáveis (veja `.env.example`):

| Variável                                                  | Uso                                                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`                                              | Assina os access tokens. Obrigatória em produção (`openssl rand -base64 48`). Em dev, sem ela, cada boot sorteia um segredo, e o ERP renova a sessão sozinho pelo refresh |
| `ERP_ADMIN_NAME`, `ERP_ADMIN_EMAIL`, `ERP_ADMIN_PASSWORD` | Administrador criado no boot, só se a tabela `users` estiver vazia. Mudar os valores depois não altera o usuário já criado                                                |

Em produção (`NODE_ENV=production`) o cookie sai com `Secure`. O ERP precisa falar com o backend pelo mesmo site: veja "Backend hospedado futuramente" no README do ERP.

## Catálogo: mais buscados e ordem das categorias

- **Buscas:** `POST /api/v1/catalog/searches` `{ term }` (204) grava, na tabela `catalog_searches`, só o termo normalizado (sem acento, em minúsculas, espaços colapsados, igual ao `normalizeForSearch` do catálogo) e a data. Nada do cliente, nem IP. Termo vazio ou com mais de 100 caracteres dá 400.
- **Mais buscados:** `GET /api/v1/catalog/products/most-searched?limit=4` (1 a 10, padrão 4) devolve `CatalogProductDto[]` com as buscas dos últimos 7 dias, só de produtos ativos no catálogo. Regra provisória (`catalog-search.util.ts`): a busca conta para todo produto cujo nome normalizado contém o termo; do mais para o menos buscado, e o empate (inclusive quem não foi buscado, que completa a lista) vai para o produto mais recente.
- **Ordem das categorias:** `GET /api/v1/categories` devolve pela coluna `position` (menor primeiro) e, depois, as categorias sem posição em ordem alfabética. `PATCH /api/v1/categories/:id` `{ position }` muda a posição (inteiro a partir de 0; `null` tira a posição). Regra provisória: ordem manual, ainda sem tela no ERP (#218).

## Fotos adicionais do produto

A foto principal fica no próprio produto (`imageUrl`/`imageKey`) e é trocada pelo `PATCH /api/v1/products/:id`. As outras ficam na tabela `product_images` (`productId`, `url`, `key`, `position`):

| Rota                                          | O que faz                                                                                                                                                                                                                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/products/:id/images`            | Multipart com o campo `image`, nas mesmas regras do cadastro (JPEG, PNG ou WebP até 5 MB; 415 para outro formato, 413 acima do tamanho). Entra depois das que já existem. Com o produto no limite de 5 fotos (a principal e mais 4), responde 400. Devolve o produto com todas as fotos |
| `DELETE /api/v1/products/:id/images/:imageId` | Remove a foto adicional e o arquivo dela no storage (204). Foto de outro produto responde 404                                                                                                                                                                                           |

O `GET /api/v1/products` devolve `images` (`{ id, url, isMain }`, a principal primeiro, com `id: null`) e o `GET /api/v1/catalog/products` (e o "mais buscados") devolve `images` como lista de URLs, na mesma ordem. Excluir o produto apaga também os arquivos das fotos adicionais. Como na troca da foto principal, o arquivo só sai do storage depois que o banco gravou, e uma falha do storage ao apagar só deixa o arquivo órfão (vai para o log), sem derrubar a operação. O limite de 5 fotos é decisão provisória, em `src/products/product-limits.ts`.

## Promoção do produto

Uma promoção por produto (#243), gravada no próprio produto (`promotionType`, `promotionValue`, `promotionStartsOn`, `promotionEndsOn`): `percent` (% inteiro de 1 a 99) ou `fixed` (centavos, menor que o preço base), do primeiro ao último dia, os dois inclusive, no horário de São Paulo. Gravar outra substitui a que havia.

| Rota | O que faz |
| --- | --- |
| `PUT /api/v1/products/:id/promotion` | JSON `{ type, value, startsOn, endsOn }` (datas `AAAA-MM-DD`). 400 com % fora de 1 a 99, desconto fixo que não fica abaixo do preço ou fim antes do início. Devolve o produto |
| `DELETE /api/v1/products/:id/promotion` | Encerra (apaga) a promoção: o produto volta ao preço normal na hora. Devolve o produto |

Não há job: o preço em vigor sai na leitura (`src/products/promotion.util.ts`). Dentro do período, o `GET /api/v1/products` e o `GET /api/v1/catalog/products` devolvem em `basePrice` e `pixPrice` os preços promocionais, com o normal em `originalPrice` (e `originalPixPrice`) e o fim em `promotionEndsAt`; fora dele, esses três vêm `null`. O desconto incide sobre o preço base, e o preço Pix é recalculado sobre o promocional com o mesmo desconto do Pix. O ERP recebe também `promotion` (`{ type, value, startsOn, endsOn, status }`, com `status` `scheduled`, `active` ou `expired`). Um preço novo (PATCH ou entrada por compra) em que o desconto fixo da promoção vigente ou agendada não cabe responde 400.

As quatro colunas vêm da migration `1796074352191-ProdutoPromocao`. Na venda (`POST /api/v1/sales`, #234), o preço cobrado é conferido com o em vigor no `soldAt` (com a promoção daquele dia), o mesmo que o PDV recebe; um preço diferente continua aceito e a venda fica com `priceMismatch`.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observer](https://observer.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
