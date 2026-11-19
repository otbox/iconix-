import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { Category } from '../src/categories/entities/category.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';
import { Product } from '../src/products/entities/product.entity.js';

describe('CategoriesController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  // Rotas de escrita exigem login (veja test/auth.e2e-spec.ts).
  let authorization: string;
  let categoriesRepository: Repository<Category>;
  let productsRepository: Repository<Product>;
  const createdCategoryIds: string[] = [];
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

    categoriesRepository = moduleFixture.get(getRepositoryToken(Category));
    productsRepository = moduleFixture.get(getRepositoryToken(Product));
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
    if (createdCategoryIds.length > 0) {
      await categoriesRepository.delete(createdCategoryIds);
      createdCategoryIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  it('lista as categorias cadastradas, incluindo a seed padrão (200)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .expect(200);

    expect(response.body.map((category: Category) => category.name)).toEqual(
      expect.arrayContaining(['Bebidas', 'Alimentos']),
    );
  });

  it('cadastra uma nova categoria (201)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', authorization)
      .send({ name: 'Bijuterias' })
      .expect(201);

    expect(response.body).toMatchObject({ name: 'Bijuterias' });
    expect(response.body.id).toBeDefined();

    createdCategoryIds.push(response.body.id);
  });

  it('rejeita nome já existente com outra grafia (409)', async () => {
    const created = await categoriesRepository.save(
      categoriesRepository.create({ name: 'Tênis' }),
    );
    createdCategoryIds.push(created.id);

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', authorization)
      .send({ name: 'tenis' })
      .expect(409);
  });

  it('rejeita payload sem nome (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', authorization)
      .send({})
      .expect(400);
  });

  it('exclui uma categoria sem produtos (204)', async () => {
    const created = await categoriesRepository.save(
      categoriesRepository.create({ name: 'Categoria Temporária' }),
    );
    createdCategoryIds.push(created.id);

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${created.id}`)
      .set('Authorization', authorization)
      .expect(204);

    await expect(
      categoriesRepository.findOneBy({ id: created.id }),
    ).resolves.toBeNull();
  });

  it('recusa excluir uma categoria usada por produtos (409)', async () => {
    const created = await categoriesRepository.save(
      categoriesRepository.create({ name: 'Categoria Em Uso' }),
    );
    createdCategoryIds.push(created.id);
    const product = await productsRepository.save(
      productsRepository.create({
        name: 'Produto da categoria em uso',
        category: created.name,
        basePrice: 1100,
        imageUrl: 'http://localhost/teste.png',
        imageKey: 'teste.png',
      }),
    );
    createdProductIds.push(product.id);

    const response = await request(app.getHttpServer())
      .delete(`/api/v1/categories/${created.id}`)
      .set('Authorization', authorization)
      .expect(409);

    expect(response.body.message).toContain('1 produto usa essa categoria');
    await expect(
      categoriesRepository.findOneBy({ id: created.id }),
    ).resolves.not.toBeNull();
  });

  it('responde 404 para categoria inexistente', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/categories/00000000-0000-4000-8000-000000000000')
      .set('Authorization', authorization)
      .expect(404);
  });

  it('rejeita id que não é UUID (400)', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/categories/nao-e-uuid')
      .set('Authorization', authorization)
      .expect(400);
  });

  describe('ordem de exibição', () => {
    async function createCategory(name: string, position: number | null) {
      const created = await categoriesRepository.save(
        categoriesRepository.create({ name, position }),
      );
      createdCategoryIds.push(created.id);
      return created;
    }

    async function listNames(): Promise<string[]> {
      const response = await request(app.getHttpServer())
        .get('/api/v1/categories')
        .expect(200);
      return response.body.map((category: Category) => category.name);
    }

    it('lista pela posição e, depois, as sem posição em ordem alfabética (200)', async () => {
      await createCategory('E2E Zeta Sem Posição', null);
      await createCategory('E2E Segunda', 1);
      await createCategory('E2E Alfa Sem Posição', null);
      await createCategory('E2E Primeira', 0);

      const names = await listNames();
      const created = names.filter((name) => name.startsWith('E2E '));

      expect(created).toEqual([
        'E2E Primeira',
        'E2E Segunda',
        'E2E Alfa Sem Posição',
        'E2E Zeta Sem Posição',
      ]);
      // Toda categoria sem posição (inclusive a seed) vem depois das posicionadas.
      expect(names.indexOf('E2E Segunda')).toBeLessThan(
        names.indexOf('Bebidas'),
      );
    });

    it('muda a posição de uma categoria (200)', async () => {
      const created = await createCategory('E2E Reordenada', null);

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/categories/${created.id}`)
        .set('Authorization', authorization)
        .send({ position: 2 })
        .expect(200);

      expect(response.body).toMatchObject({ id: created.id, position: 2 });
      await expect(
        categoriesRepository.findOneBy({ id: created.id }),
      ).resolves.toMatchObject({ position: 2 });
    });

    it.each([
      ['negativa', -1],
      ['não inteira', 1.5],
      ['ausente', undefined],
    ])('recusa posição %s sem mudar nada (400)', async (_, position) => {
      const created = await createCategory('E2E Posição Inválida', 4);

      await request(app.getHttpServer())
        .patch(`/api/v1/categories/${created.id}`)
        .set('Authorization', authorization)
        .send(position === undefined ? {} : { position })
        .expect(400);

      await expect(
        categoriesRepository.findOneBy({ id: created.id }),
      ).resolves.toMatchObject({ position: 4 });
    });

    it('exige login para mudar a posição (401)', async () => {
      const created = await createCategory('E2E Sem Login', null);

      await request(app.getHttpServer())
        .patch(`/api/v1/categories/${created.id}`)
        .send({ position: 0 })
        .expect(401);
    });

    it('responde 404 para categoria inexistente', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/categories/00000000-0000-4000-8000-000000000000')
        .set('Authorization', authorization)
        .send({ position: 0 })
        .expect(404);
    });
  });
});
