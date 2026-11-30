import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { In, Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { Product } from '../src/products/entities/product.entity.js';
import { Sale } from '../src/sales/entities/sale.entity.js';
import { StockMovement } from '../src/stock/entities/stock-movement.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

describe('SalesController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let productsRepository: Repository<Product>;
  let salesRepository: Repository<Sale>;
  let movementsRepository: Repository<StockMovement>;
  const createdProductIds: string[] = [];
  const createdSaleIds: string[] = [];

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    // Só a listagem e os mais vendidos pedem login (leitura de gestão).
    testUser = await createTestUser(moduleFixture);
    authorization = await loginAs(app, testUser);

    productsRepository = moduleFixture.get(getRepositoryToken(Product));
    salesRepository = moduleFixture.get(getRepositoryToken(Sale));
    movementsRepository = moduleFixture.get(getRepositoryToken(StockMovement));
  });

  afterEach(async () => {
    // Os itens saem junto com a venda (ON DELETE CASCADE).
    if (createdSaleIds.length > 0) {
      await salesRepository.delete(createdSaleIds);
      createdSaleIds.length = 0;
    }
    if (createdProductIds.length > 0) {
      // O histórico não tem FK para o produto, então sai à parte.
      await movementsRepository.delete({ productId: In(createdProductIds) });
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  async function createProduct(stockQuantity: number): Promise<Product> {
    const product = await productsRepository.save(
      productsRepository.create({
        name: 'Pilha AA 2un',
        category: 'Eletrônicos',
        basePrice: 550,
        description: null,
        imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
        imageKey: 'products/fake.png',
        stockQuantity,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  function buildSale(product: Product, quantity: unknown = 1) {
    const id = randomUUID();
    createdSaleIds.push(id);
    return {
      id,
      items: [{ productId: product.id, quantity, unitPrice: 500 }],
      paymentMethod: 'cash',
      receivedAmount: 2000,
    };
  }

  async function stockOf(product: Product): Promise<number> {
    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    return saved.stockQuantity;
  }

  describe('POST /api/v1/sales', () => {
    it('registra a venda e desconta o estoque (201)', async () => {
      const product = await createProduct(10);

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send({ ...buildSale(product, 3), discount: 100 })
        .expect(201);

      expect(response.body).toMatchObject({
        subtotal: 1500,
        discount: 100,
        total: 1400,
        items: [
          {
            productId: product.id,
            name: 'Pilha AA 2un',
            quantity: 3,
            unitPrice: 500,
            total: 1500,
          },
        ],
        stockWarnings: [],
      });
      await expect(stockOf(product)).resolves.toBe(7);
    });

    it('conclui a venda com estoque 0, deixa -1 e avisa (201)', async () => {
      const product = await createProduct(0);

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(buildSale(product))
        .expect(201);

      expect(response.body.stockWarnings).toEqual([
        { productId: product.id, name: 'Pilha AA 2un', stockQuantity: -1 },
      ]);
      await expect(stockOf(product)).resolves.toBe(-1);
    });

    it('a venda aparece no histórico do estoque como baixa (201)', async () => {
      const product = await createProduct(5);
      const sale = buildSale(product, 2);

      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(201);
      // O reenvio do mesmo id não grava a baixa de novo.
      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(200);

      const movements = await movementsRepository.find({
        where: { productId: product.id },
      });
      expect(movements).toHaveLength(1);
      expect(movements[0]).toMatchObject({
        type: 'sale',
        quantity: 2,
        previousStock: 5,
        resultingStock: 3,
      });
    });

    it('com o produto em -1, outra venda deixa -2 sem erro (201)', async () => {
      const product = await createProduct(-1);

      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(buildSale(product))
        .expect(201);

      await expect(stockOf(product)).resolves.toBe(-2);
    });

    it('reenviar o mesmo id devolve a venda gravada sem descontar de novo (200)', async () => {
      const product = await createProduct(5);
      const sale = buildSale(product, 2);

      const first = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(201);
      const retry = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(200);

      expect(retry.body).toMatchObject({
        id: sale.id,
        total: first.body.total,
      });
      await expect(stockOf(product)).resolves.toBe(3);
    });

    it.each([0, -1, 1.5])('rejeita a quantidade %j (400)', async (quantity) => {
      const product = await createProduct(5);

      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(buildSale(product, quantity))
        .expect(400);

      await expect(stockOf(product)).resolves.toBe(5);
    });

    it('rejeita desconto maior que o subtotal (400)', async () => {
      const product = await createProduct(5);

      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send({ ...buildSale(product), discount: 501 })
        .expect(400);

      await expect(stockOf(product)).resolves.toBe(5);
    });

    it('retorna 404 com o id quando o produto não existe', async () => {
      const product = await createProduct(5);
      const missingId = randomUUID();
      const sale = buildSale(product);
      sale.items.push({ productId: missingId, quantity: 1, unitPrice: 500 });

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(404);

      expect(response.body.message).toContain(missingId);
      await expect(stockOf(product)).resolves.toBe(5);
      await expect(salesRepository.findOneBy({ id: sale.id })).resolves.toBe(
        null,
      );
    });
  });

  describe('GET /api/v1/sales e /top-products', () => {
    // Dias no passado que nenhum outro arquivo usa: as suítes rodam em
    // paralelo no mesmo banco. 15h em São Paulo é 18h no UTC: dias fora do
    // horário de verão, que em fevereiro de 2001 punha a loja em UTC−2.
    const DAY_1 = '2001-03-03';
    const DAY_2 = '2001-03-04';

    async function registerSale(
      product: Product,
      quantity: number,
      soldAt: string,
      discount = 0,
    ) {
      const sale = { ...buildSale(product, quantity), soldAt, discount };
      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(201);
      return sale;
    }

    function list(query: Record<string, string | number>) {
      return request(app.getHttpServer())
        .get('/api/v1/sales')
        .query(query)
        .set('Authorization', authorization);
    }

    function topProducts(query: Record<string, string | number>) {
      return request(app.getHttpServer())
        .get('/api/v1/sales/top-products')
        .query(query)
        .set('Authorization', authorization);
    }

    it('lista as vendas do período, da mais recente, em centavos (200)', async () => {
      const product = await createProduct(50);
      const older = await registerSale(product, 1, `${DAY_1}T13:00:00.000Z`);
      const newer = await registerSale(
        product,
        3,
        `${DAY_1}T18:00:00.000Z`,
        100,
      );

      const response = await list({
        from: DAY_1,
        to: DAY_1,
        productId: product.id,
      }).expect(200);

      expect(response.body).toEqual({
        items: [
          {
            id: newer.id,
            soldAt: `${DAY_1}T18:00:00.000Z`,
            subtotal: 1500,
            discount: 100,
            total: 1400,
            paymentMethod: 'cash',
            itemsCount: 3,
          },
          expect.objectContaining({ id: older.id, itemsCount: 1 }),
        ],
        totalCount: 2,
        page: 1,
        limit: 20,
      });
    });

    it('o dia vai até 23:59 de São Paulo e pagina pelo limit (200)', async () => {
      const product = await createProduct(50);
      // 23:30 do dia 1 em São Paulo já é dia 2 no UTC.
      const lateNight = await registerSale(
        product,
        1,
        `${DAY_2}T02:30:00.000Z`,
      );
      await registerSale(product, 1, `${DAY_2}T18:00:00.000Z`);

      const day1 = await list({ from: DAY_1, productId: product.id });
      expect(day1.body.items.map((sale: { id: string }) => sale.id)).toEqual([
        lateNight.id,
      ]);

      const page2 = await list({
        from: DAY_1,
        to: DAY_2,
        productId: product.id,
        limit: 1,
        page: 2,
      }).expect(200);
      expect(page2.body).toMatchObject({ totalCount: 2, page: 2, limit: 1 });
      expect(page2.body.items[0].id).toBe(lateNight.id);
    });

    it('mais vendidos do período por unidades, com o total em centavos (200)', async () => {
      const coffee = await createProduct(50);
      const batteries = await createProduct(50);
      await registerSale(coffee, 2, `${DAY_1}T15:00:00.000Z`);
      await registerSale(batteries, 5, `${DAY_1}T16:00:00.000Z`);
      await registerSale(coffee, 1, `${DAY_1}T17:00:00.000Z`);

      const response = await topProducts({ from: DAY_1, to: DAY_1 }).expect(
        200,
      );

      const mine = response.body.filter((row: { productId: string }) =>
        [coffee.id, batteries.id].includes(row.productId),
      );
      expect(mine).toEqual([
        {
          productId: batteries.id,
          name: 'Pilha AA 2un',
          quantity: 5,
          total: 2500,
        },
        {
          productId: coffee.id,
          name: 'Pilha AA 2un',
          quantity: 3,
          total: 1500,
        },
      ]);
    });

    it('período sem vendas devolve listas vazias (200)', async () => {
      const empty = { from: '1990-01-01', to: '1990-01-31' };
      const sales = await list(empty).expect(200);
      expect(sales.body).toMatchObject({ items: [], totalCount: 0 });
      const top = await topProducts(empty).expect(200);
      expect(top.body).toEqual([]);
    });

    it.each([
      ['from depois de to', { from: '2026-11-10', to: '2026-11-01' }],
      ['limit acima de 100', { limit: 101 }],
      ['data inválida', { from: '2026-02-30' }],
    ])('recusa %s com 400', async (_case, query) => {
      await list(query).expect(400);
      await topProducts(query).expect(400);
    });

    it('sem login responde 401', async () => {
      await request(app.getHttpServer()).get('/api/v1/sales').expect(401);
      await request(app.getHttpServer())
        .get('/api/v1/sales/top-products')
        .expect(401);
    });
  });

  describe('GET /api/v1/sales/summary', () => {
    // Dias só deste bloco: o resumo soma todas as vendas do período, e as
    // suítes rodam em paralelo no mesmo banco.
    const DAY = '2001-03-10';
    const EMPTY = { from: '1990-02-01', to: '1990-02-28' };

    function summary(query: Record<string, string>) {
      return request(app.getHttpServer())
        .get('/api/v1/sales/summary')
        .query(query)
        .set('Authorization', authorization);
    }

    async function registerSale(
      product: Product,
      quantity: number,
      soldAt: string,
      discount = 0,
    ) {
      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send({ ...buildSale(product, quantity), soldAt, discount })
        .expect(201);
    }

    it('3 vendas no dia, uma com desconto: contagem, totais e ticket médio em centavos (200)', async () => {
      const product = await createProduct(50);
      await registerSale(product, 2, `${DAY}T13:00:00.000Z`);
      await registerSale(product, 1, `${DAY}T15:00:00.000Z`);
      await registerSale(product, 3, `${DAY}T18:00:00.000Z`, 200);

      const response = await summary({ from: DAY, to: DAY }).expect(200);

      // 500 por unidade: 1000 + 500 + 1500 = 3000, menos 200 de desconto.
      expect(response.body).toEqual({
        from: DAY,
        to: DAY,
        salesCount: 3,
        grossTotal: 3000,
        discountTotal: 200,
        netTotal: 2800,
        averageTicket: 933,
        byPaymentMethod: [
          { paymentMethod: 'cash', salesCount: 3, total: 2800 },
        ],
        topProducts: [
          {
            productId: product.id,
            name: 'Pilha AA 2un',
            quantity: 6,
            total: 3000,
          },
        ],
        lastSoldAt: `${DAY}T18:00:00.000Z`,
      });
    });

    it('a venda das 22h da loja conta no dia dela (200)', async () => {
      const product = await createProduct(50);
      // 22h de 11/03 em São Paulo é 01h de 12/03 no UTC.
      await registerSale(product, 1, '2001-03-12T01:00:00.000Z');

      const day11 = await summary({ from: '2001-03-11' }).expect(200);
      expect(day11.body).toMatchObject({ salesCount: 1, netTotal: 500 });
      const day12 = await summary({ from: '2001-03-12' }).expect(200);
      expect(day12.body).toMatchObject({ salesCount: 0, netTotal: 0 });
    });

    it('período sem vendas devolve zeros e listas vazias (200)', async () => {
      const response = await summary(EMPTY).expect(200);
      expect(response.body).toEqual({
        ...EMPTY,
        salesCount: 0,
        grossTotal: 0,
        discountTotal: 0,
        netTotal: 0,
        averageTicket: 0,
        byPaymentMethod: [],
        topProducts: [],
        lastSoldAt: null,
      });
    });

    it.each([
      ['from depois de to', { from: '2026-11-10', to: '2026-11-01' }],
      ['data inválida', { from: '2026-02-30' }],
      ['filtro que o resumo não tem', { paymentMethod: 'cash' }],
    ])('recusa %s com 400', async (_case, query) => {
      await summary(query).expect(400);
    });

    it('sem login responde 401', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/sales/summary')
        .expect(401);
    });
  });

  describe('GET /api/v1/sales/:id', () => {
    it('devolve a venda registrada (200)', async () => {
      const product = await createProduct(5);
      const sale = buildSale(product, 2);
      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(sale)
        .expect(201);

      const response = await request(app.getHttpServer())
        .get(`/api/v1/sales/${sale.id}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: sale.id,
        total: 1000,
        paymentMethod: 'cash',
        receivedAmount: 2000,
        items: [{ productId: product.id, quantity: 2 }],
      });
    });

    it('retorna 404 quando a venda não existe', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/sales/${randomUUID()}`)
        .expect(404);
    });
  });
  describe('Pix e cartão (#234)', () => {
    // R$ 110,00 no cartão e R$ 100,00 no Pix/dinheiro.
    async function createSpeaker(): Promise<Product> {
      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Caixinha de Som BT',
          category: 'Eletrônicos',
          basePrice: 11000,
          pixDiscountPercent: 9.09,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
          imageKey: 'products/fake.png',
          stockQuantity: 5,
        }),
      );
      createdProductIds.push(product.id);
      return product;
    }

    function speakerSale(
      product: Product,
      paymentMethod: string,
      unitPrice: number,
    ) {
      const id = randomUUID();
      createdSaleIds.push(id);
      return {
        id,
        items: [{ productId: product.id, quantity: 1, unitPrice }],
        paymentMethod,
      };
    }

    it('grava a venda no Pix pelo preço Pix (201)', async () => {
      const product = await createSpeaker();

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(speakerSale(product, 'pix', 10000))
        .expect(201);

      expect(response.body).toMatchObject({
        paymentMethod: 'pix',
        total: 10000,
        receivedAmount: null,
        priceMismatch: false,
      });
    });

    it('grava a venda no cartão pelo preço base (201)', async () => {
      const product = await createSpeaker();

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(speakerSale(product, 'card', 11000))
        .expect(201);

      expect(response.body).toMatchObject({
        paymentMethod: 'card',
        total: 11000,
        priceMismatch: false,
      });
      await expect(stockOf(product)).resolves.toBe(4);
    });

    it('aceita o cartão cobrado pelo preço Pix e marca a diferença (201)', async () => {
      const product = await createSpeaker();

      const response = await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(speakerSale(product, 'card', 10000))
        .expect(201);

      expect(response.body).toMatchObject({ priceMismatch: true });
    });

    it('recusa forma de pagamento desconhecida sem baixar o estoque (400)', async () => {
      const product = await createSpeaker();

      await request(app.getHttpServer())
        .post('/api/v1/sales')
        .send(speakerSale(product, 'boleto', 10000))
        .expect(400);

      await expect(stockOf(product)).resolves.toBe(5);
    });
  });
});
