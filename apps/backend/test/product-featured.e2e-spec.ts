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

// Destaque na vitrine (#160): marcado à mão no ERP, sem prazo. O catálogo
// mostra em "Destaques da Semana" só os produtos em destaque.
describe('Destaque na vitrine (e2e)', () => {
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

  async function findIn(path: string, id: string) {
    const list = await request(app.getHttpServer()).get(path).expect(200);
    return list.body.find((item: { id: string }) => item.id === id);
  }

  it('cadastra em destaque, que o GET do ERP e o catálogo devolvem (201)', async () => {
    const created = await postProduct({ isFeatured: 'true' }).expect(201);
    createdProductIds.push(created.body.id);

    expect(created.body.isFeatured).toBe(true);
    expect(await findIn('/api/v1/products', created.body.id)).toMatchObject({
      isFeatured: true,
    });
    expect(
      await findIn('/api/v1/catalog/products', created.body.id),
    ).toMatchObject({ isFeatured: true });
  });

  it('cadastra sem o campo, que nasce fora do destaque (201)', async () => {
    const created = await postProduct().expect(201);
    createdProductIds.push(created.body.id);

    expect(created.body.isFeatured).toBe(false);
  });

  it('liga e desliga o destaque no PATCH (200)', async () => {
    const created = await postProduct().expect(201);
    createdProductIds.push(created.body.id);

    const featured = await patchProduct(created.body.id, {
      isFeatured: 'true',
    }).expect(200);
    expect(featured.body.isFeatured).toBe(true);

    const unfeatured = await patchProduct(created.body.id, {
      isFeatured: 'false',
    }).expect(200);
    expect(unfeatured.body.isFeatured).toBe(false);
  });

  it('produto em destaque fora do catálogo não aparece no catálogo', async () => {
    const created = await postProduct({ isFeatured: 'true' }).expect(201);
    createdProductIds.push(created.body.id);

    await patchProduct(created.body.id, {
      isActiveInCatalog: 'false',
    }).expect(200);

    expect(
      await findIn('/api/v1/catalog/products', created.body.id),
    ).toBeUndefined();
    expect(await findIn('/api/v1/products', created.body.id)).toMatchObject({
      isFeatured: true,
      isActiveInCatalog: false,
    });
  });

  it('recusa valor que não é "true"/"false" no POST, citando o campo (400)', async () => {
    const response = await postProduct({ isFeatured: 'sim' }).expect(400);
    expect(JSON.stringify(response.body.message)).toContain('isFeatured');
  });

  it('recusa valor que não é "true"/"false" no PATCH (400)', async () => {
    const created = await postProduct().expect(201);
    createdProductIds.push(created.body.id);

    const response = await patchProduct(created.body.id, {
      isFeatured: '1',
    }).expect(400);
    expect(JSON.stringify(response.body.message)).toContain('isFeatured');
  });
});
