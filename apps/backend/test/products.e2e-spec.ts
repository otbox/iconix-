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

// PNG 1x1 transparente válido, usado como fixture de imagem sem commitar um arquivo binário.
const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

// EAN-13 com verificador certo e sorteado, para não esbarrar no código de
// barras de um produto que já esteja no banco de desenvolvimento.
function randomEan13(): string {
  const digits = Array.from({ length: 12 }, () =>
    Math.floor(Math.random() * 10),
  );
  const sum = digits
    .reverse()
    .reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0);
  return `${digits.reverse().join('')}${(10 - (sum % 10)) % 10}`;
}

describe('ProductsController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  // Rotas de escrita exigem login (veja test/auth.e2e-spec.ts).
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

  it('cadastra um produto com sucesso (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .field('costPrice', '400')
      .field('description', 'Refrigerante de cola')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      name: 'Refrigerante 2L',
      category: 'Bebidas',
      basePrice: 1090,
      costPrice: 400,
    });
    expect(response.body.id).toBeDefined();
    expect(response.body.imageUrl).toEqual(expect.stringContaining('http'));

    createdProductIds.push(response.body.id);
  });

  it('cadastra com quantidade inicial e registra a movimentação initial (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .field('costPrice', '400')
      .field('stockQuantity', '12')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(response.body.id);

    expect(response.body.stockQuantity).toBe(12);
    expect(response.body.code).toBeTruthy();
    const movements = await movementsRepository.find({
      where: { productId: response.body.id },
    });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      type: 'initial',
      quantity: 12,
      previousStock: 0,
      resultingStock: 12,
      unitCost: 400,
    });
  });

  it('cadastra com estoque mínimo, que a rota de estoque devolve (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .field('minStock', '5')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(response.body.id);

    const stock = await request(app.getHttpServer())
      .get('/api/v1/stock')
      .set('Authorization', authorization)
      .expect(200);
    expect(stock.body).toContainEqual(
      expect.objectContaining({ productId: response.body.id, minStock: 5 }),
    );
  });

  it('cadastra sem estoque mínimo, e o produto usa o padrão da loja (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(response.body.id);

    const settings = await request(app.getHttpServer())
      .get('/api/v1/stock/settings')
      .set('Authorization', authorization)
      .expect(200);
    expect(response.body).toMatchObject({
      minStock: settings.body.defaultMinStock,
      productMinStock: null,
    });
    const stock = await request(app.getHttpServer())
      .get('/api/v1/stock')
      .set('Authorization', authorization)
      .expect(200);
    expect(stock.body).toContainEqual(
      expect.objectContaining({
        productId: response.body.id,
        minStock: settings.body.defaultMinStock,
        productMinStock: null,
      }),
    );
  });

  it.each(['-1', '1.5'])(
    'rejeita minStock inválido "%s" no cadastro (400)',
    async (minStock) => {
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', authorization)
        .field('name', 'Refrigerante 2L')
        .field('category', 'Bebidas')
        .field('basePrice', '1090')
        .field('minStock', minStock)
        .attach('image', VALID_PNG, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(400);
    },
  );

  it('sem quantidade inicial, o estoque nasce 0 e sem movimentação (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(response.body.id);

    expect(response.body.stockQuantity).toBe(0);
    await expect(
      movementsRepository.countBy({ productId: response.body.id }),
    ).resolves.toBe(0);
  });

  it.each(['-1', '1.5', 'abc'])(
    'rejeita stockQuantity inválido "%s" no cadastro (400)',
    async (stockQuantity) => {
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', authorization)
        .field('name', 'Refrigerante 2L')
        .field('category', 'Bebidas')
        .field('basePrice', '1090')
        .field('stockQuantity', stockQuantity)
        .attach('image', VALID_PNG, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(400);
    },
  );

  it('usa costPrice 0 quando não informado (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(response.body.costPrice).toBe(0);

    createdProductIds.push(response.body.id);
  });

  it('rejeita quando falta um campo obrigatório (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita preço base menor ou igual a zero (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '0')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita preço base não inteiro (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '10.9')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita quando o preço base não é enviado (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('cadastra com desconto do Pix e devolve o preço Pix e o desconto calculados (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '2090')
      .field('pixDiscountPercent', '5')
      .field('costPrice', '990')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(response.body.id);

    expect(response.body).toMatchObject({
      costPrice: 990,
      basePrice: 2090,
      pixDiscountPercent: 5,
      pixDiscountAmount: 104,
      pixPrice: 1986,
    });
    // O preço Pix e o desconto não existem no banco: só saem na resposta.
    expect(response.body).not.toHaveProperty('cashPrice');
    expect(response.body).not.toHaveProperty('cardPrice');
    const saved = await productsRepository.findOneByOrFail({
      id: response.body.id,
    });
    expect(saved).not.toHaveProperty('pixPrice');
    expect(saved.pixDiscountPercent).toBe(5);
  });

  it.each([
    ['negativo', '-1'],
    ['acima de 99,99', '100'],
    ['com mais de 2 casas', '5.555'],
  ])('rejeita desconto do Pix %s (400)', async (_, discount) => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .field('pixDiscountPercent', discount)
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita desconto que deixa o preço Pix abaixo de 1 centavo (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1')
      .field('pixDiscountPercent', '99.99')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it.each(['cashPrice', 'cardPrice', 'pixPrice', 'pixDiscountAmount'])(
    'não aceita %s: o preço Pix e o desconto são calculados (400)',
    async (field) => {
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', authorization)
        .field('name', 'Refrigerante 2L')
        .field('category', 'Bebidas')
        .field('basePrice', '1090')
        .field(field, '999')
        .attach('image', VALID_PNG, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(400);
    },
  );

  it('rejeita preço de custo negativo (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .field('costPrice', '-1')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  describe('limite dos preços (int do banco)', () => {
    const MAX_MESSAGE = 'não pode passar de R$ 21.474.836,47.';

    function postProduct(fields: Record<string, string>) {
      const req = request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', authorization)
        .field('name', 'Produto de preço alto')
        .field('category', 'Bebidas');
      for (const [key, value] of Object.entries(fields)) {
        req.field(key, value);
      }
      return req.attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      });
    }

    it('rejeita basePrice acima do limite e não grava nada (400)', async () => {
      const before = await productsRepository.count();

      const response = await postProduct({ basePrice: '2147483648' }).expect(
        400,
      );

      expect(JSON.stringify(response.body.message)).toContain(MAX_MESSAGE);
      expect(await productsRepository.count()).toBe(before);
    });

    it('rejeita costPrice acima do limite e não grava nada (400)', async () => {
      const before = await productsRepository.count();

      const response = await postProduct({
        basePrice: '1090',
        costPrice: '2147483648',
      }).expect(400);

      expect(JSON.stringify(response.body.message)).toContain(MAX_MESSAGE);
      expect(await productsRepository.count()).toBe(before);
    });

    it('salva basePrice no limite, com desconto do Pix (201)', async () => {
      const response = await postProduct({
        basePrice: '2147483647',
        pixDiscountPercent: '5',
        costPrice: '2147483647',
      }).expect(201);
      createdProductIds.push(response.body.id);

      expect(response.body.basePrice).toBe(2147483647);
      expect(response.body.costPrice).toBe(2147483647);
      expect(response.body.pixPrice).toBeLessThan(2147483647);
    });
  });

  it('rejeita categoria inválida (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Categoria Inexistente')
      .field('basePrice', '1090')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita arquivo com formato não suportado (415)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'file.txt',
        contentType: 'text/plain',
      })
      .expect(415);
  });

  it('rejeita arquivo maior que o limite permitido (413)', async () => {
    const oversizedImage = Buffer.alloc(6 * 1024 * 1024, 1);

    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090')
      .attach('image', oversizedImage, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(413);
  });

  function postProduct(fields: Record<string, string> = {}) {
    const req = request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Refrigerante 2L')
      .field('category', 'Bebidas')
      .field('basePrice', '1090');
    for (const [name, value] of Object.entries(fields)) req.field(name, value);
    return req.attach('image', VALID_PNG, {
      filename: 'photo.png',
      contentType: 'image/png',
    });
  }

  describe('código interno e código de barras', () => {
    it('gera um code para cada produto, sem expor a sequência (201)', async () => {
      const first = await postProduct().expect(201);
      createdProductIds.push(first.body.id);
      const second = await postProduct().expect(201);
      createdProductIds.push(second.body.id);

      expect(first.body.code).toMatch(/^[A-HJKMNP-Z2-9]{5,}$/);
      expect(second.body.code).toMatch(/^[A-HJKMNP-Z2-9]{5,}$/);
      expect(second.body.code).not.toBe(first.body.code);
      expect(first.body).not.toHaveProperty('codeNumber');

      const list = await request(app.getHttpServer())
        .get('/api/v1/products')
        .expect(200);
      const listed = list.body.find(
        (item: { id: string }) => item.id === first.body.id,
      );
      expect(listed.code).toBe(first.body.code);
      expect(listed).not.toHaveProperty('codeNumber');
    });

    it('cadastra sem código de barras, que fica null (201)', async () => {
      const response = await postProduct().expect(201);
      createdProductIds.push(response.body.id);

      expect(response.body.barcode).toBeNull();
    });

    it('cadastra com código de barras (201)', async () => {
      const barcode = randomEan13();
      const response = await postProduct({ barcode }).expect(201);
      createdProductIds.push(response.body.id);

      expect(response.body.barcode).toBe(barcode);
    });

    it('rejeita código de barras com verificador errado ou letras (400)', async () => {
      const valid = randomEan13();
      const wrongCheckDigit = `${valid.slice(0, -1)}${(Number(valid.slice(-1)) + 1) % 10}`;

      await postProduct({ barcode: wrongCheckDigit }).expect(400);
      await postProduct({ barcode: '78910334810AB' }).expect(400);
    });

    it('rejeita código de barras de outro produto (409)', async () => {
      const barcode = randomEan13();
      const first = await postProduct({ barcode }).expect(201);
      createdProductIds.push(first.body.id);

      await postProduct({ barcode }).expect(409);
    });

    it('não aceita mudar o code pelo PATCH (400)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);

      await request(app.getHttpServer())
        .patch(`/api/v1/products/${created.body.id}`)
        .set('Authorization', authorization)
        .field('code', 'AAAAA')
        .expect(400);
    });

    it('troca e apaga o código de barras pelo PATCH (200)', async () => {
      const created = await postProduct({ barcode: randomEan13() }).expect(201);
      createdProductIds.push(created.body.id);
      const newBarcode = randomEan13();

      const changed = await request(app.getHttpServer())
        .patch(`/api/v1/products/${created.body.id}`)
        .set('Authorization', authorization)
        .field('barcode', newBarcode)
        .expect(200);
      expect(changed.body.barcode).toBe(newBarcode);
      expect(changed.body.code).toBe(created.body.code);

      const cleared = await request(app.getHttpServer())
        .patch(`/api/v1/products/${created.body.id}`)
        .set('Authorization', authorization)
        .field('barcode', '')
        .expect(200);
      expect(cleared.body.barcode).toBeNull();
    });

    it('rejeita no PATCH o código de barras de outro produto (409)', async () => {
      const barcode = randomEan13();
      const owner = await postProduct({ barcode }).expect(201);
      createdProductIds.push(owner.body.id);
      const other = await postProduct().expect(201);
      createdProductIds.push(other.body.id);

      await request(app.getHttpServer())
        .patch(`/api/v1/products/${other.body.id}`)
        .set('Authorization', authorization)
        .field('barcode', barcode)
        .expect(409);
    });
  });

  describe('GET /api/v1/products', () => {
    it('lista os produtos cadastrados (200)', async () => {
      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Refrigerante 2L',
          category: 'Bebidas',
          basePrice: 2090,
          pixDiscountPercent: 5,
          costPrice: 400,
          description: 'Refrigerante de cola',
          imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
          imageKey: 'products/fake.png',
        }),
      );
      createdProductIds.push(product.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/products')
        .expect(200);

      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: product.id,
            name: 'Refrigerante 2L',
            category: 'Bebidas',
            costPrice: 400,
            basePrice: 2090,
            pixDiscountPercent: 5,
            pixDiscountAmount: 104,
            pixPrice: 1986,
          }),
        ]),
      );
    });

    it('não inclui produtos que não existem mais na base (200)', async () => {
      const before = await request(app.getHttpServer())
        .get('/api/v1/products')
        .expect(200);

      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Suco de Uva 1L',
          category: 'Bebidas',
          basePrice: 879,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/fake2.png',
          imageKey: 'products/fake2.png',
        }),
      );

      await productsRepository.delete(product.id);

      const after = await request(app.getHttpServer())
        .get('/api/v1/products')
        .expect(200);

      expect(after.body).toHaveLength(before.body.length);
      expect(after.body).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: product.id })]),
      );
    });
  });

  describe('DELETE /api/v1/products/:id', () => {
    it('remove um produto existente (204)', async () => {
      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Água Mineral 500ml',
          category: 'Bebidas',
          basePrice: 390,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/fake3.png',
          imageKey: 'products/fake3.png',
        }),
      );

      await request(app.getHttpServer())
        .delete(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .expect(204);

      await expect(
        productsRepository.findOneBy({ id: product.id }),
      ).resolves.toBeNull();
    });

    it('retorna 404 quando o produto não existe', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/products/00000000-0000-0000-0000-000000000000')
        .set('Authorization', authorization)
        .expect(404);
    });

    it('retorna 400 quando o id não é um uuid válido', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/products/not-a-uuid')
        .set('Authorization', authorization)
        .expect(400);
    });
  });

  describe('PATCH /api/v1/products/:id', () => {
    async function createProduct(): Promise<Product> {
      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Suco de Laranja 1L',
          category: 'Bebidas',
          basePrice: 979,
          costPrice: 300,
          description: 'Suco natural',
          imageUrl: 'http://localhost:9000/iconix-product-images/fake4.png',
          imageKey: 'products/fake4.png',
        }),
      );
      createdProductIds.push(product.id);
      return product;
    }

    it('atualiza apenas os campos enviados, mantendo os demais (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('basePrice', '999')
        .expect(200);

      expect(response.body).toMatchObject({
        id: product.id,
        name: 'Suco de Laranja 1L',
        category: 'Bebidas',
        basePrice: 999,
        pixPrice: 999,
        costPrice: 300,
        description: 'Suco natural',
        imageKey: 'products/fake4.png',
      });
    });

    it('altera o estoque mínimo, que a rota de estoque devolve (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('minStock', '7')
        .expect(200);

      expect(response.body.minStock).toBe(7);
      const stock = await request(app.getHttpServer())
        .get('/api/v1/stock')
        .set('Authorization', authorization)
        .expect(200);
      expect(stock.body).toContainEqual(
        expect.objectContaining({ productId: product.id, minStock: 7 }),
      );
    });

    it('mínimo vazio volta o produto ao padrão da loja (200)', async () => {
      const product = await createProduct();
      await productsRepository.update(product.id, { minStock: 7 });

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('minStock', '')
        .expect(200);

      expect(response.body.productMinStock).toBeNull();
    });

    it.each(['-1', '1.5'])(
      'rejeita minStock inválido "%s" (400)',
      async (minStock) => {
        const product = await createProduct();

        await request(app.getHttpServer())
          .patch(`/api/v1/products/${product.id}`)
          .set('Authorization', authorization)
          .field('minStock', minStock)
          .expect(400);
      },
    );

    it('atualiza costPrice (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('costPrice', '350')
        .expect(200);

      expect(response.body.costPrice).toBe(350);
      expect(response.body.basePrice).toBe(979);
    });

    it.each(['basePrice', 'costPrice'])(
      'rejeita %s acima do limite e mantém o produto (400)',
      async (field) => {
        const product = await createProduct();

        const response = await request(app.getHttpServer())
          .patch(`/api/v1/products/${product.id}`)
          .set('Authorization', authorization)
          .field(field, '2147483648')
          .expect(400);

        expect(JSON.stringify(response.body.message)).toContain(
          `${field} não pode passar de R$ 21.474.836,47.`,
        );
        const stored = await productsRepository.findOneByOrFail({
          id: product.id,
        });
        expect(stored.basePrice).toBe(979);
        expect(stored.costPrice).toBe(300);
      },
    );

    it('aceita costPrice no limite (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('costPrice', '2147483647')
        .expect(200);

      expect(response.body.costPrice).toBe(2147483647);
    });

    it('atualiza só o desconto do Pix e recalcula o preço Pix sobre o preço base (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('pixDiscountPercent', '10')
        .expect(200);

      // 10% de 979 = 97,9: o Pix fica em 881 e o desconto em 98.
      expect(response.body).toMatchObject({
        basePrice: 979,
        pixDiscountPercent: 10,
        pixPrice: 881,
        pixDiscountAmount: 98,
      });
    });

    it('zerar o desconto devolve o Pix ao preço base (200)', async () => {
      const product = await createProduct();
      await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('pixDiscountPercent', '10')
        .expect(200);

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('pixDiscountPercent', '0')
        .expect(200);

      expect(response.body).toMatchObject({
        pixDiscountPercent: 0,
        pixPrice: 979,
        pixDiscountAmount: 0,
      });
    });

    it('rejeita preço base que, com o desconto já gravado, zera o Pix (400)', async () => {
      const product = await createProduct();
      await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('pixDiscountPercent', '99')
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('basePrice', '1')
        .expect(400);
    });

    it('não aceita cashPrice nem cardPrice (400)', async () => {
      const product = await createProduct();

      for (const field of ['cashPrice', 'cardPrice']) {
        await request(app.getHttpServer())
          .patch(`/api/v1/products/${product.id}`)
          .set('Authorization', authorization)
          .field(field, '999')
          .expect(400);
      }
    });

    it('não aceita stockQuantity: o estoque muda só por movimentação (400)', async () => {
      const product = await createProduct();

      await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('stockQuantity', '12')
        .expect(400);
    });

    it('substitui a imagem quando uma nova é enviada (200)', async () => {
      const product = await createProduct();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .attach('image', VALID_PNG, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(200);

      expect(response.body.imageKey).not.toBe('products/fake4.png');
      expect(response.body.imageUrl).toEqual(expect.stringContaining('http'));
    });

    it('rejeita categoria inválida (400)', async () => {
      const product = await createProduct();

      await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('category', 'Categoria Inexistente')
        .expect(400);
    });

    it('retorna 404 quando o produto não existe', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/products/00000000-0000-0000-0000-000000000000')
        .set('Authorization', authorization)
        .field('name', 'Novo nome')
        .expect(404);
    });

    it('retorna 400 quando o id não é um uuid válido', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/products/not-a-uuid')
        .set('Authorization', authorization)
        .field('name', 'Novo nome')
        .expect(400);
    });

    it('desativa e reativa um produto no catálogo (200)', async () => {
      const product = await createProduct();

      const deactivated = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('isActiveInCatalog', 'false')
        .expect(200);
      expect(deactivated.body.isActiveInCatalog).toBe(false);

      const reactivated = await request(app.getHttpServer())
        .patch(`/api/v1/products/${product.id}`)
        .set('Authorization', authorization)
        .field('isActiveInCatalog', 'true')
        .expect(200);
      expect(reactivated.body.isActiveInCatalog).toBe(true);
    });
  });

  describe('GET /api/v1/catalog/products', () => {
    it('lista apenas os produtos ativos no catálogo (200)', async () => {
      const activeProduct = await productsRepository.save(
        productsRepository.create({
          name: 'Café Torrado 500g',
          category: 'Alimentos',
          basePrice: 1650,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/fake5.png',
          imageKey: 'products/fake5.png',
        }),
      );
      createdProductIds.push(activeProduct.id);

      const inactiveProduct = await productsRepository.save(
        productsRepository.create({
          name: 'Chá Verde 20un',
          category: 'Alimentos',
          basePrice: 880,
          description: null,
          imageUrl: 'http://localhost:9000/iconix-product-images/fake6.png',
          imageKey: 'products/fake6.png',
          isActiveInCatalog: false,
        }),
      );
      createdProductIds.push(inactiveProduct.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/products')
        .expect(200);

      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: activeProduct.id }),
        ]),
      );
      expect(response.body).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: inactiveProduct.id }),
        ]),
      );
    });

    it('não expõe campos internos de gestão (200)', async () => {
      const product = await productsRepository.save(
        productsRepository.create({
          name: 'Achocolatado 400g',
          category: 'Alimentos',
          basePrice: 1320,
          pixDiscountPercent: 10,
          costPrice: 500,
          description: 'Achocolatado em pó',
          imageUrl: 'http://localhost:9000/iconix-product-images/fake7.png',
          imageKey: 'products/fake7.png',
        }),
      );
      createdProductIds.push(product.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/products')
        .expect(200);

      const returned = response.body.find(
        (item: { id: string }) => item.id === product.id,
      );

      expect(returned).toMatchObject({
        id: product.id,
        name: 'Achocolatado 400g',
        category: 'Alimentos',
        basePrice: 1320,
        pixPrice: 1188,
        description: 'Achocolatado em pó',
        imageUrl: expect.stringContaining('http'),
      });
      expect(returned).not.toHaveProperty('costPrice');
      expect(returned).not.toHaveProperty('pixDiscountPercent');
      expect(returned).not.toHaveProperty('pixDiscountAmount');
      expect(returned).not.toHaveProperty('cashPrice');
      expect(returned).not.toHaveProperty('cardPrice');
      expect(returned).not.toHaveProperty('stockQuantity');
      expect(returned).not.toHaveProperty('imageKey');
      expect(returned).not.toHaveProperty('barcode');
      expect(returned).not.toHaveProperty('codeNumber');
      expect(returned).not.toHaveProperty('isActiveInCatalog');
      expect(returned).not.toHaveProperty('createdAt');
      expect(returned).not.toHaveProperty('updatedAt');
    });

    it('expõe o code, que o cliente cita para a loja (200)', async () => {
      const created = await postProduct({ barcode: randomEan13() }).expect(201);
      createdProductIds.push(created.body.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/products')
        .expect(200);

      const returned = response.body.find(
        (item: { id: string }) => item.id === created.body.id,
      );
      expect(returned.code).toBe(created.body.code);
      expect(returned).not.toHaveProperty('barcode');
    });

    it.each([
      ['com saldo', 3, true],
      ['sem saldo', 0, false],
      ['com saldo negativo (venda sem estoque)', -2, false],
    ])(
      'informa isAvailable de um produto %s, sem expor a quantidade (200)',
      async (_, stockQuantity, isAvailable) => {
        const product = await productsRepository.save(
          productsRepository.create({
            name: `Produto ${stockQuantity} un`,
            category: 'Alimentos',
            basePrice: 1100,
            description: null,
            imageUrl: 'http://localhost:9000/iconix-product-images/fake8.png',
            imageKey: 'products/fake8.png',
            stockQuantity,
          }),
        );
        createdProductIds.push(product.id);

        const response = await request(app.getHttpServer())
          .get('/api/v1/catalog/products')
          .expect(200);

        const returned = response.body.find(
          (item: { id: string }) => item.id === product.id,
        );
        expect(returned.isAvailable).toBe(isAvailable);
        expect(returned).not.toHaveProperty('stockQuantity');
      },
    );
  });
});
