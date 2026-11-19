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

describe('SalesController (e2e)', () => {
  let app: INestApplication<App>;
  let productsRepository: Repository<Product>;
  let salesRepository: Repository<Sale>;
  let movementsRepository: Repository<StockMovement>;
  const createdProductIds: string[] = [];
  const createdSaleIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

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
