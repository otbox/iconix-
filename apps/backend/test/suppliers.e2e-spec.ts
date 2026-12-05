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
import { Supplier } from '../src/suppliers/entities/supplier.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

const MISSING_ID = '33333333-3333-4333-8333-333333333333';

describe('SuppliersController (e2e) — fornecedor do produto e da entrada (#306)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let suppliersRepository: Repository<Supplier>;
  let productsRepository: Repository<Product>;
  let movementsRepository: Repository<StockMovement>;
  const createdSupplierIds: string[] = [];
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

    suppliersRepository = moduleFixture.get(getRepositoryToken(Supplier));
    productsRepository = moduleFixture.get(getRepositoryToken(Product));
    movementsRepository = moduleFixture.get(getRepositoryToken(StockMovement));
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await movementsRepository.delete({ productId: In(createdProductIds) });
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
    if (createdSupplierIds.length > 0) {
      await suppliersRepository.delete(createdSupplierIds);
      createdSupplierIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  async function postSupplier(body: Record<string, unknown>) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/suppliers')
      .set('Authorization', authorization)
      .send(body);
    if (response.status === 201) createdSupplierIds.push(response.body.id);
    return response;
  }

  async function createProduct(supplierId: string | null = null) {
    const product = await productsRepository.save(
      productsRepository.create({
        name: 'Cabo USB-C 1m',
        category: 'Eletrônicos',
        basePrice: 2500,
        costPrice: 900,
        description: null,
        imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
        imageKey: 'products/fake.png',
        stockQuantity: 4,
        supplierId,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  it.each([
    ['GET', '/api/v1/suppliers'],
    ['POST', '/api/v1/suppliers'],
    ['PATCH', `/api/v1/suppliers/${MISSING_ID}`],
  ])('%s %s exige login (401)', async (method, path) => {
    const server = app.getHttpServer();
    const call =
      method === 'GET'
        ? request(server).get(path)
        : method === 'POST'
          ? request(server).post(path)
          : request(server).patch(path);
    await call.expect(401);
  });

  it('fornecedor sem telefone aparece no GET (201 e 200)', async () => {
    const created = await postSupplier({ name: 'Distrib. Elétrica' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: 'Distrib. Elétrica',
      phone: null,
    });

    const list = await request(app.getHttpServer())
      .get('/api/v1/suppliers')
      .set('Authorization', authorization)
      .expect(200);
    expect(list.body).toContainEqual(
      expect.objectContaining({ id: created.body.id, phone: null }),
    );
  });

  it('PATCH troca o telefone e mantém o nome (200)', async () => {
    const created = await postSupplier({ name: 'Atacado Sul' });

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/suppliers/${created.body.id}`)
      .set('Authorization', authorization)
      .send({ phone: '(27) 99999-0000' })
      .expect(200);

    expect(response.body).toMatchObject({
      name: 'Atacado Sul',
      phone: '(27) 99999-0000',
    });
  });

  it('nome vazio dá 400', async () => {
    expect((await postSupplier({ name: '   ' })).status).toBe(400);
    expect((await postSupplier({})).status).toBe(400);
  });

  it('PATCH de fornecedor inexistente dá 404', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/suppliers/${MISSING_ID}`)
      .set('Authorization', authorization)
      .send({ name: 'X' })
      .expect(404);
  });

  it('produto ligado traz o fornecedor no GET /products', async () => {
    const supplier = await postSupplier({ name: 'Distrib. Elétrica' });
    const product = await createProduct();

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${product.id}`)
      .set('Authorization', authorization)
      .field('supplierId', supplier.body.id)
      .expect(200);

    const list = await request(app.getHttpServer())
      .get('/api/v1/products')
      .expect(200);
    expect(list.body).toContainEqual(
      expect.objectContaining({
        id: product.id,
        supplierId: supplier.body.id,
        supplierName: 'Distrib. Elétrica',
      }),
    );
  });

  it('supplierId inexistente no produto dá 400', async () => {
    const product = await createProduct();

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${product.id}`)
      .set('Authorization', authorization)
      .field('supplierId', MISSING_ID)
      .expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved.supplierId).toBeNull();
  });

  it('entrada por compra traz o fornecedor do produto na lista de movimentações', async () => {
    const supplier = await postSupplier({ name: 'Distrib. Elétrica' });
    const product = await createProduct(supplier.body.id);

    await request(app.getHttpServer())
      .post('/api/v1/stock/movements')
      .set('Authorization', authorization)
      .send({
        productId: product.id,
        type: 'purchase',
        quantity: 3,
        date: '2026-11-18',
      })
      .expect(201);

    const movements = await request(app.getHttpServer())
      .get(`/api/v1/stock/movements?productId=${product.id}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(movements.body[0]).toMatchObject({
      type: 'purchase',
      supplierId: supplier.body.id,
      supplierName: 'Distrib. Elétrica',
    });
  });

  it('entrada com fornecedor em texto livre continua aceita (#258)', async () => {
    const product = await createProduct();

    const response = await request(app.getHttpServer())
      .post('/api/v1/stock/movements')
      .set('Authorization', authorization)
      .send({
        productId: product.id,
        type: 'purchase',
        quantity: 1,
        date: '2026-11-18',
        supplierName: 'Feira da Vila',
      })
      .expect(201);

    expect(response.body.lastEntry).toMatchObject({
      supplierName: 'Feira da Vila',
    });
  });

  it('entrada com supplierId inexistente dá 400 sem mexer no estoque', async () => {
    const product = await createProduct();

    await request(app.getHttpServer())
      .post('/api/v1/stock/movements')
      .set('Authorization', authorization)
      .send({
        productId: product.id,
        type: 'purchase',
        quantity: 1,
        date: '2026-11-18',
        supplierId: MISSING_ID,
      })
      .expect(400);

    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved.stockQuantity).toBe(4);
  });
});
