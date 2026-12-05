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
// (#158), coleção e características (#164) e fotos adicionais (#163).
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

  describe('coleção e características', () => {
    it('cadastra com coleção e características, que o GET e o catálogo devolvem (201)', async () => {
      const created = await postProduct({
        collection: 'Coleção Essencial',
        highlights: JSON.stringify(['Bateria 8h', 'Bluetooth 5.0']),
      }).expect(201);
      createdProductIds.push(created.body.id);

      const expected = {
        collection: 'Coleção Essencial',
        highlights: ['Bateria 8h', 'Bluetooth 5.0'],
      };
      expect(created.body).toMatchObject(expected);
      expect(await listedProduct(created.body.id)).toMatchObject(expected);
      const catalog = await request(app.getHttpServer())
        .get('/api/v1/catalog/products')
        .expect(200);
      expect(
        catalog.body.find(
          (item: { id: string }) => item.id === created.body.id,
        ),
      ).toMatchObject(expected);
    });

    it('sem coleção nem características, devolve null e [] (201)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);

      expect(created.body.collection).toBeNull();
      expect(created.body.highlights).toEqual([]);
    });

    it('apaga a coleção e as características no PATCH (200)', async () => {
      const created = await postProduct({
        collection: 'Coleção Essencial',
        highlights: JSON.stringify(['Bateria 8h']),
      }).expect(201);
      createdProductIds.push(created.body.id);

      const updated = await patchProduct(created.body.id, {
        collection: '',
        highlights: '[]',
      }).expect(200);

      expect(updated.body).toMatchObject({ collection: null, highlights: [] });
    });

    it('recusa mais de 6 características (400)', async () => {
      const response = await postProduct({
        highlights: JSON.stringify(Array(7).fill('ok')),
      }).expect(400);
      expect(JSON.stringify(response.body.message)).toContain('highlights');
    });

    it('recusa coleção com mais de 60 caracteres (400)', async () => {
      const response = await postProduct({
        collection: 'C'.repeat(61),
      }).expect(400);
      expect(JSON.stringify(response.body.message)).toContain('collection');
    });
  });

  describe('fotos adicionais', () => {
    function postImage(
      id: string,
      file: Buffer = VALID_PNG,
      contentType = 'image/png',
    ) {
      return request(app.getHttpServer())
        .post(`/api/v1/products/${id}/images`)
        .set('Authorization', authorization)
        .attach('image', file, { filename: 'extra.png', contentType });
    }

    it('acrescenta fotos, que o GET e o catálogo devolvem depois da principal (201)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);
      expect(created.body.images).toEqual([
        { id: null, url: created.body.imageUrl, isMain: true },
      ]);

      const first = await postImage(created.body.id).expect(201);
      const second = await postImage(created.body.id).expect(201);

      expect(second.body.images).toHaveLength(3);
      expect(second.body.images[0]).toMatchObject({ isMain: true });
      expect(second.body.images[1].id).toBe(first.body.images[1].id);
      const listed = await listedProduct(created.body.id);
      expect(listed.images).toEqual(second.body.images);
      const catalog = await request(app.getHttpServer())
        .get('/api/v1/catalog/products')
        .expect(200);
      expect(
        catalog.body.find((item: { id: string }) => item.id === created.body.id)
          .images,
      ).toEqual(second.body.images.map((image: { url: string }) => image.url));
    });

    it('remove uma foto adicional (204)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);
      const added = await postImage(created.body.id).expect(201);
      const imageId = added.body.images[1].id;

      await request(app.getHttpServer())
        .delete(`/api/v1/products/${created.body.id}/images/${imageId}`)
        .set('Authorization', authorization)
        .expect(204);

      expect((await listedProduct(created.body.id)).images).toHaveLength(1);
    });

    it('recusa a sexta foto (400)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);
      for (let i = 0; i < 4; i += 1) {
        await postImage(created.body.id).expect(201);
      }

      await postImage(created.body.id).expect(400);
    });

    it('recusa formato não suportado (415) e exige login (401)', async () => {
      const created = await postProduct().expect(201);
      createdProductIds.push(created.body.id);

      await postImage(
        created.body.id,
        Buffer.from('not-an-image'),
        'text/plain',
      ).expect(415);
      await request(app.getHttpServer())
        .post(`/api/v1/products/${created.body.id}/images`)
        .attach('image', VALID_PNG, {
          filename: 'extra.png',
          contentType: 'image/png',
        })
        .expect(401);
    });

    it('responde 404 para foto de outro produto', async () => {
      const owner = await postProduct().expect(201);
      const other = await postProduct().expect(201);
      createdProductIds.push(owner.body.id, other.body.id);
      const added = await postImage(owner.body.id).expect(201);

      await request(app.getHttpServer())
        .delete(
          `/api/v1/products/${other.body.id}/images/${added.body.images[1].id}`,
        )
        .set('Authorization', authorization)
        .expect(404);
    });
  });
});
