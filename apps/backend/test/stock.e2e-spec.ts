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
import { StockMovement } from '../src/stock/entities/stock-movement.entity.js';
import {
  STOCK_SETTINGS_ID,
  StockSettings,
} from '../src/stock/entities/stock-settings.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

describe('StockController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let productsRepository: Repository<Product>;
  let movementsRepository: Repository<StockMovement>;
  let settingsRepository: Repository<StockSettings>;
  // O mínimo da loja de antes dos testes, que volta no fim de cada um.
  let originalDefaultMinStock: number;
  const createdProductIds: string[] = [];

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    testUser = await createTestUser(moduleFixture);
    authorization = await loginAs(app, testUser);

    productsRepository = moduleFixture.get(getRepositoryToken(Product));
    movementsRepository = moduleFixture.get(getRepositoryToken(StockMovement));
    settingsRepository = moduleFixture.get(getRepositoryToken(StockSettings));
    const settings = await settingsRepository.findOneByOrFail({
      id: STOCK_SETTINGS_ID,
    });
    originalDefaultMinStock = settings.defaultMinStock;
  });

  afterEach(async () => {
    await settingsRepository.update(STOCK_SETTINGS_ID, {
      defaultMinStock: originalDefaultMinStock,
    });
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

  async function createProduct(stockQuantity = 10): Promise<Product> {
    const product = await productsRepository.save(
      productsRepository.create({
        name: 'Pilha AA 2un',
        category: 'Eletrônicos',
        basePrice: 550,
        costPrice: 300,
        description: null,
        imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
        imageKey: 'products/fake.png',
        stockQuantity,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  function postMovement(body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post('/api/v1/stock/movements')
      .set('Authorization', authorization)
      .send({ date: '2026-10-21', ...body });
  }

  it.each([
    ['GET', '/api/v1/stock'],
    ['GET', '/api/v1/stock/summary'],
    ['GET', '/api/v1/stock/locations'],
    ['GET', '/api/v1/stock/settings'],
    ['GET', '/api/v1/stock/movements'],
    ['POST', '/api/v1/stock/movements'],
  ])('%s %s exige login (401)', async (method, path) => {
    const server = app.getHttpServer();
    const call =
      method === 'GET' ? request(server).get(path) : request(server).post(path);
    await call.expect(401);
  });

  it('lista o estoque real do produto, com mínimo e ideal (200)', async () => {
    const product = await createProduct(7);
    await productsRepository.update(product.id, {
      minStock: 3,
      idealStock: 20,
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/stock')
      .set('Authorization', authorization)
      .expect(200);

    expect(response.body).toContainEqual(
      expect.objectContaining({
        productId: product.id,
        currentStock: 7,
        minStock: 3,
        productMinStock: 3,
        idealStock: 20,
      }),
    );
  });

  it('compra soma ao estoque, guarda o histórico e atualiza o custo (201)', async () => {
    const product = await createProduct(10);

    const response = await postMovement({
      productId: product.id,
      type: 'purchase',
      quantity: 5,
      supplierName: 'Distrib. Elétrica',
      invoiceNumber: '4412',
      unitCost: 350,
    }).expect(201);

    expect(response.body).toMatchObject({
      productId: product.id,
      currentStock: 15,
      lastEntry: { supplierName: 'Distrib. Elétrica', invoiceNumber: '4412' },
    });
    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved.stockQuantity).toBe(15);
    expect(saved.costPrice).toBe(350);
    // Sem preço no corpo, o preço de venda não muda pela entrada.
    expect(saved.basePrice).toBe(550);
    expect(saved.pixDiscountPercent).toBe(0);
  });

  it('compra com preço base e desconto do Pix reprecifica o produto (201)', async () => {
    const product = await createProduct(10);

    await postMovement({
      productId: product.id,
      type: 'purchase',
      quantity: 5,
      unitCost: 350,
      basePrice: 2090,
      pixDiscountPercent: 5,
    }).expect(201);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved).toMatchObject({
      stockQuantity: 15,
      costPrice: 350,
      basePrice: 2090,
      pixDiscountPercent: 5,
    });
  });

  it('compra só com o desconto mantém o preço base (201)', async () => {
    const product = await createProduct(10);

    await postMovement({
      productId: product.id,
      type: 'purchase',
      quantity: 1,
      pixDiscountPercent: 10,
    }).expect(201);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved).toMatchObject({ basePrice: 550, pixDiscountPercent: 10 });
  });

  it('rejeita preço fora da compra e não mexe no estoque (400)', async () => {
    const product = await createProduct(10);

    await postMovement({
      productId: product.id,
      type: 'adjustment',
      quantity: 1,
      basePrice: 999,
    }).expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved).toMatchObject({ stockQuantity: 10, basePrice: 550 });
  });

  it('rejeita desconto que zera o preço Pix e desfaz a compra (400)', async () => {
    const product = await createProduct(10);

    await postMovement({
      productId: product.id,
      type: 'purchase',
      quantity: 5,
      basePrice: 1,
      pixDiscountPercent: 99.99,
    }).expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved).toMatchObject({ stockQuantity: 10, basePrice: 550 });
  });

  it('ajuste tira do estoque e inventário substitui pela contagem (201)', async () => {
    const product = await createProduct(10);

    await postMovement({
      productId: product.id,
      type: 'adjustment',
      quantity: 4,
    })
      .expect(201)
      .expect(({ body }) => expect(body.currentStock).toBe(6));
    await postMovement({
      productId: product.id,
      type: 'inventory',
      quantity: 9,
    })
      .expect(201)
      .expect(({ body }) => expect(body.currentStock).toBe(9));
  });

  it('rejeita ajuste maior que o estoque, sem mudar o saldo (400)', async () => {
    const product = await createProduct(3);

    await postMovement({
      productId: product.id,
      type: 'adjustment',
      quantity: 4,
    }).expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved.stockQuantity).toBe(3);
  });

  it.each([
    ['quantidade zero numa compra', { type: 'purchase', quantity: 0 }],
    ['quantidade decimal', { type: 'purchase', quantity: 1.5 }],
    ['tipo sale (só a venda grava)', { type: 'sale', quantity: 1 }],
  ])('rejeita %s (400)', async (_label, body) => {
    const product = await createProduct();

    await postMovement({ productId: product.id, ...body }).expect(400);
  });

  it('produto inexistente dá 404', async () => {
    await postMovement({
      productId: '99999999-9999-4999-8999-999999999999',
      type: 'purchase',
      quantity: 1,
    }).expect(404);
  });

  it('lista as movimentações de um produto, da mais nova, com limite (200)', async () => {
    const product = await createProduct(10);
    for (const quantity of [1, 2, 3]) {
      await postMovement({
        productId: product.id,
        type: 'purchase',
        quantity,
      }).expect(201);
    }

    const all = await request(app.getHttpServer())
      .get('/api/v1/stock/movements')
      .query({ productId: product.id })
      .set('Authorization', authorization)
      .expect(200);
    expect(all.body.map((m: StockMovement) => m.quantity)).toEqual([3, 2, 1]);

    const limited = await request(app.getHttpServer())
      .get('/api/v1/stock/movements')
      .query({ productId: product.id, limit: 2 })
      .set('Authorization', authorization)
      .expect(200);
    expect(limited.body).toHaveLength(2);

    await request(app.getHttpServer())
      .get('/api/v1/stock/movements')
      .query({ productId: 'nao-e-uuid' })
      .set('Authorization', authorization)
      .expect(400);
  });

  it('quebra entra no período e no impacto ao custo; período invertido dá 400 (#180)', async () => {
    const product = await createProduct(0);
    await postMovement({
      productId: product.id,
      type: 'purchase',
      quantity: 10,
      unitCost: 820,
      date: '2020-01-10',
    }).expect(201);
    await postMovement({
      productId: product.id,
      type: 'breakage',
      quantity: 2,
      date: '2020-01-11',
    }).expect(201);

    const list = await request(app.getHttpServer())
      .get('/api/v1/stock/movements')
      .query({ productId: product.id, type: 'breakage', from: '2020-01-11' })
      .set('Authorization', authorization)
      .expect(200);
    expect(list.body).toEqual([
      expect.objectContaining({
        quantity: 2,
        unitCost: 820,
        resultingStock: 8,
      }),
    ]);

    const impact = await request(app.getHttpServer())
      .get('/api/v1/stock/movements/impact')
      .query({ from: '2020-01-10', to: '2020-01-11' })
      .set('Authorization', authorization)
      .expect(200);
    expect(impact.body.entries.value).toBeGreaterThanOrEqual(8200);
    expect(impact.body.losses.value).toBeGreaterThanOrEqual(1640);

    await request(app.getHttpServer())
      .get('/api/v1/stock/movements/impact')
      .query({ from: '2020-01-12', to: '2020-01-11' })
      .set('Authorization', authorization)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/stock/movements')
      .query({ from: '2020-02-30' })
      .set('Authorization', authorization)
      .expect(400);
  });

  it('altera o mínimo do produto (200) e rejeita negativo (400)', async () => {
    const product = await createProduct();

    await request(app.getHttpServer())
      .patch(`/api/v1/stock/${product.id}`)
      .set('Authorization', authorization)
      .send({ minStock: 4 })
      .expect(200)
      .expect(({ body }) => expect(body.minStock).toBe(4));
    await request(app.getHttpServer())
      .patch(`/api/v1/stock/${product.id}`)
      .set('Authorization', authorization)
      .send({ minStock: -1 })
      .expect(400);
  });

  it('mínimo null volta o produto ao padrão da loja (200)', async () => {
    const product = await createProduct();
    await productsRepository.update(product.id, { minStock: 4 });

    await request(app.getHttpServer())
      .patch(`/api/v1/stock/${product.id}`)
      .set('Authorization', authorization)
      .send({ minStock: null })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          minStock: originalDefaultMinStock,
          productMinStock: null,
        }),
      );
  });

  it('altera o mínimo padrão da loja (200), que vale para quem não tem o próprio', async () => {
    const product = await createProduct();
    await productsRepository.update(product.id, { minStock: null });

    await request(app.getHttpServer())
      .patch('/api/v1/stock/settings')
      .set('Authorization', authorization)
      .send({ defaultMinStock: 6 })
      .expect(200)
      .expect(({ body }) => expect(body).toEqual({ defaultMinStock: 6 }));

    await request(app.getHttpServer())
      .get('/api/v1/stock/settings')
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body).toEqual({ defaultMinStock: 6 }));
    const stock = await request(app.getHttpServer())
      .get('/api/v1/stock')
      .set('Authorization', authorization)
      .expect(200);
    expect(stock.body).toContainEqual(
      expect.objectContaining({
        productId: product.id,
        minStock: 6,
        productMinStock: null,
      }),
    );
  });

  it.each([-1, 1.5, ''])(
    'rejeita mínimo padrão da loja inválido "%s" (400)',
    async (defaultMinStock) => {
      await request(app.getHttpServer())
        .patch('/api/v1/stock/settings')
        .set('Authorization', authorization)
        .send({ defaultMinStock })
        .expect(400);
    },
  );
});
