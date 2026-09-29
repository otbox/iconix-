import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { Product } from '../src/products/entities/product.entity.js';

// PNG 1x1 transparente válido, usado como fixture de imagem sem commitar um arquivo binário.
const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

describe('ProductsController (e2e)', () => {
  let app: INestApplication<App>;
  let productsRepository: Repository<Product>;
  const createdProductIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    productsRepository = moduleFixture.get(getRepositoryToken(Product));
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('cadastra um produto com sucesso (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000001')
      .field('category', 'Bebidas')
      .field('price', '999')
      .field('description', 'Refrigerante de cola')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      name: 'Refrigerante 2L',
      barcode: '7891000000001',
      category: 'Bebidas',
      price: 999,
    });
    expect(response.body.id).toBeDefined();
    expect(response.body.imageUrl).toEqual(expect.stringContaining('http'));

    createdProductIds.push(response.body.id);
  });

  it('cadastra um produto sem categoria e sem imagem (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Produto sem categoria')
      .field('barcode', '7891000000002')
      .field('price', '1490')
      .expect(201);

    expect(response.body).toMatchObject({
      name: 'Produto sem categoria',
      barcode: '7891000000002',
      category: null,
      price: 1490,
      imageUrl: null,
      imageKey: null,
    });

    createdProductIds.push(response.body.id);
  });

  it('rejeita quando falta um campo obrigatório (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('barcode', '7891000000003')
      .field('category', 'Bebidas')
      .field('price', '999')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita preço menor ou igual a zero (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000004')
      .field('category', 'Bebidas')
      .field('price', '0')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita preço não inteiro (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000005')
      .field('category', 'Bebidas')
      .field('price', '9.99')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita categoria inválida (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000006')
      .field('category', 'Categoria Inexistente')
      .field('price', '999')
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(400);
  });

  it('rejeita arquivo com formato não suportado (415)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000007')
      .field('category', 'Bebidas')
      .field('price', '999')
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
      .field('name', 'Refrigerante 2L')
      .field('barcode', '7891000000008')
      .field('category', 'Bebidas')
      .field('price', '999')
      .attach('image', oversizedImage, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(413);
  });
});
