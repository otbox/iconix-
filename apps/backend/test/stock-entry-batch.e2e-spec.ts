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
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

// Código de barras sorteado: os arquivos e2e rodam em paralelo no mesmo banco.
function randomBarcode(): string {
  return String(Math.floor(Math.random() * 1e13)).padStart(13, '9');
}

describe('Entrada por leitura (e2e, #308)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let productsRepository: Repository<Product>;
  let movementsRepository: Repository<StockMovement>;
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
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await movementsRepository.delete({ productId: In(createdProductIds) });
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  async function createProduct(stockQuantity: number, code: string) {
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
        barcode: randomBarcode(),
        code,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  // Código interno fora do alfabeto do Sqids (tem "0"): nunca bate com um
  // produto de verdade.
  function randomInternalCode(): string {
    return `T0${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  function postBatch(body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post('/api/v1/stock/movements/batch')
      .set('Authorization', authorization)
      .send({ date: '2026-11-18', ...body });
  }

  it('busca pelo código de barras e pelo código interno (200)', async () => {
    const product = await createProduct(4, randomInternalCode());

    const byBarcode = await request(app.getHttpServer())
      .get(`/api/v1/products/by-code/${product.barcode}`)
      .expect(200);
    expect(byBarcode.body).toMatchObject({ id: product.id });

    const byCode = await request(app.getHttpServer())
      .get(
        `/api/v1/products/by-code/${encodeURIComponent(`#${product.code?.toLowerCase()}`)}`,
      )
      .expect(200);
    expect(byCode.body).toMatchObject({ id: product.id });
  });

  it('código não cadastrado dá 404 com mensagem clara', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/products/by-code/0000000000017')
      .expect(404);

    expect(response.body.message).toBe(
      'Nenhum produto com o código 0000000000017.',
    );
  });

  it('POST /stock/movements/batch exige login (401)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/stock/movements/batch')
      .expect(401);
  });

  it('lote com dois produtos aumenta o estoque de cada um (201)', async () => {
    const pilha = await createProduct(10, randomInternalCode());
    const cabo = await createProduct(2, randomInternalCode());

    const response = await postBatch({
      items: [
        { code: pilha.barcode, quantity: 3 },
        { code: cabo.code, quantity: 5 },
      ],
    }).expect(201);

    expect(response.body).toEqual([
      expect.objectContaining({ productId: pilha.id, currentStock: 13 }),
      expect.objectContaining({ productId: cabo.id, currentStock: 7 }),
    ]);
    const movements = await movementsRepository.findBy({
      productId: In([pilha.id, cabo.id]),
    });
    expect(movements).toHaveLength(2);
    expect(movements.every((movement) => movement.type === 'purchase')).toBe(
      true,
    );
  });

  it('lote com código inexistente dá 404 e nada é gravado', async () => {
    const pilha = await createProduct(10, randomInternalCode());

    await postBatch({
      items: [
        { code: pilha.barcode, quantity: 3 },
        { code: '0000000000017', quantity: 1 },
      ],
    }).expect(404);

    const saved = await productsRepository.findOneByOrFail({ id: pilha.id });
    expect(saved.stockQuantity).toBe(10);
    expect(await movementsRepository.countBy({ productId: pilha.id })).toBe(0);
  });

  it('quantidade menor que 1 dá 400', async () => {
    const pilha = await createProduct(10, randomInternalCode());

    await postBatch({ items: [{ code: pilha.barcode, quantity: 0 }] }).expect(
      400,
    );
    await postBatch({ items: [] }).expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: pilha.id });
    expect(saved.stockQuantity).toBe(10);
  });
});
