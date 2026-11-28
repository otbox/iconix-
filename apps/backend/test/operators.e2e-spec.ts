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
import { Operator } from '../src/operators/entities/operator.entity.js';
import { Product } from '../src/products/entities/product.entity.js';
import { Sale } from '../src/sales/entities/sale.entity.js';
import { StockMovement } from '../src/stock/entities/stock-movement.entity.js';

describe('Operadores do caixa (e2e)', () => {
  let app: INestApplication<App>;
  let operatorsRepository: Repository<Operator>;
  let productsRepository: Repository<Product>;
  let salesRepository: Repository<Sale>;
  let movementsRepository: Repository<StockMovement>;
  const createdOperatorIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdSaleIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    operatorsRepository = moduleFixture.get(getRepositoryToken(Operator));
    productsRepository = moduleFixture.get(getRepositoryToken(Product));
    salesRepository = moduleFixture.get(getRepositoryToken(Sale));
    movementsRepository = moduleFixture.get(getRepositoryToken(StockMovement));
  });

  afterEach(async () => {
    if (createdSaleIds.length > 0) {
      await salesRepository.delete(createdSaleIds);
      createdSaleIds.length = 0;
    }
    if (createdProductIds.length > 0) {
      await movementsRepository.delete({ productId: In(createdProductIds) });
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
    if (createdOperatorIds.length > 0) {
      await operatorsRepository.delete(createdOperatorIds);
      createdOperatorIds.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  async function createOperator(name: string, active = true) {
    const operator = await operatorsRepository.save(
      operatorsRepository.create({ name, active }),
    );
    createdOperatorIds.push(operator.id);
    return operator;
  }

  async function createProduct(stockQuantity: number): Promise<Product> {
    const product = await productsRepository.save(
      productsRepository.create({
        name: 'Cabo USB-C',
        category: 'Eletrônicos',
        basePrice: 1000,
        description: null,
        imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
        imageKey: 'products/fake.png',
        stockQuantity,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  function buildSale(product: Product, operatorId?: string) {
    const id = randomUUID();
    createdSaleIds.push(id);
    return {
      id,
      items: [{ productId: product.id, quantity: 1, unitPrice: 1000 }],
      paymentMethod: 'cash',
      receivedAmount: 1000,
      soldAt: '2026-11-18T13:00:00.000Z',
      ...(operatorId ? { operatorId } : {}),
    };
  }

  it('GET /api/v1/operators lista os ativos, sem login', async () => {
    const active = await createOperator('Operador e2e ativo');
    const inactive = await createOperator('Operador e2e inativo', false);

    const response = await request(app.getHttpServer())
      .get('/api/v1/operators')
      .expect(200);

    const ids = (response.body as Array<{ id: string }>).map((op) => op.id);
    expect(ids).toContain(active.id);
    expect(ids).not.toContain(inactive.id);
  });

  it('a venda com operador guarda o nome, e o GET da venda devolve os dois', async () => {
    const operator = await createOperator('Esposa e2e');
    const product = await createProduct(5);
    const sale = buildSale(product, operator.id);

    await request(app.getHttpServer())
      .post('/api/v1/sales')
      .send(sale)
      .expect(201);
    // Renomear depois não muda a venda já gravada.
    await operatorsRepository.update(operator.id, { name: 'Outro nome' });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/sales/${sale.id}`)
      .expect(200);
    expect(response.body).toMatchObject({
      operatorId: operator.id,
      operatorName: 'Esposa e2e',
      soldAt: '2026-11-18T13:00:00.000Z',
    });
  });

  it('aceita a venda antiga, sem operador (201)', async () => {
    const product = await createProduct(5);

    const response = await request(app.getHttpServer())
      .post('/api/v1/sales')
      .send(buildSale(product))
      .expect(201);

    expect(response.body).toMatchObject({
      operatorId: null,
      operatorName: null,
    });
  });

  it('recusa operador inexistente (400) sem gravar nem baixar o estoque', async () => {
    const product = await createProduct(5);
    const sale = buildSale(product, randomUUID());

    await request(app.getHttpServer())
      .post('/api/v1/sales')
      .send(sale)
      .expect(400);

    await expect(salesRepository.findOneBy({ id: sale.id })).resolves.toBe(
      null,
    );
    const saved = await productsRepository.findOneByOrFail({ id: product.id });
    expect(saved.stockQuantity).toBe(5);
  });
});
