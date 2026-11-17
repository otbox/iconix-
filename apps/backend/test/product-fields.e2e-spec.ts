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
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

// PNG 1x1 transparente válido, usado como fixture de imagem sem commitar um
// arquivo binário.
const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

// Campos do produto que entraram depois do cadastro básico: marca e detalhe
// (#158).
describe('Campos novos do produto (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let productsRepository: Repository<Product>;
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
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  function postProduct(fields: Record<string, string> = {}) {
    const req = request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Pilha AA')
      .field('category', 'Bebidas')
      .field('basePrice', '1090');
    for (const [name, value] of Object.entries(fields)) req.field(name, value);
    return req.attach('image', VALID_PNG, {
      filename: 'photo.png',
      contentType: 'image/png',
    });
  }

  function patchProduct(id: string, fields: Record<string, string>) {
    const req = request(app.getHttpServer())
      .patch(`/api/v1/products/${id}`)
      .set('Authorization', authorization);
    for (const [name, value] of Object.entries(fields)) req.field(name, value);
    return req;
  }

  async function listedProduct(id: string) {
    const list = await request(app.getHttpServer())
      .get('/api/v1/products')
      .expect(200);
    return list.body.find((item: { id: string }) => item.id === id);
  }

  describe('marca e detalhe', () => {
    it('cadastra com marca e detalhe, que o GET devolve (201)', async () => {
      const created = await postProduct({
        brand: 'PowerMax',
        variant: 'Longa Duração',
      }).expect(201);
      createdProductIds.push(created.body.id);

      expect(created.body).toMatchObject({
        brand: 'PowerMax',
        variant: 'Longa Duração',
      });
      expect(await listedProduct(created.body.id)).toMatchObject({
        brand: 'PowerMax',
        variant: 'Longa Duração',
      });
    });

    it('cadastra sem marca e detalhe, que ficam null (201)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);

      expect(created.body.brand).toBeNull();
      expect(created.body.variant).toBeNull();
    });

    it('altera a marca e apaga o detalhe com texto vazio (200)', async () => {
      const created = await postProduct({
        brand: 'PowerMax',
        variant: 'Longa Duração',
      }).expect(201);
      createdProductIds.push(created.body.id);

      const updated = await patchProduct(created.body.id, {
        brand: 'DeskCare',
        variant: '',
      }).expect(200);

      expect(updated.body).toMatchObject({ brand: 'DeskCare', variant: null });
    });

    it('recusa marca com mais de 60 caracteres, citando o campo (400)', async () => {
      const response = await postProduct({ brand: 'M'.repeat(61) }).expect(400);
      expect(JSON.stringify(response.body.message)).toContain('brand');
    });

    it('recusa detalhe com mais de 60 caracteres no PATCH (400)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);

      const response = await patchProduct(created.body.id, {
        variant: 'D'.repeat(61),
      }).expect(400);
      expect(JSON.stringify(response.body.message)).toContain('variant');
    });
  });
});
