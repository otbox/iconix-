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
import { Product } from '../src/products/entities/product.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

describe('Subcategorias (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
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

  // Os produtos saem antes das categorias; as subcategorias saem junto com a
  // categoria (ON DELETE CASCADE).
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

  async function createCategory(name: string): Promise<Category> {
    const created = await categoriesRepository.save(
      categoriesRepository.create({ name }),
    );
    createdCategoryIds.push(created.id);
    return created;
  }

  async function createSubcategory(categoryId: string, name: string) {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/categories/${categoryId}/subcategories`)
      .set('Authorization', authorization)
      .send({ name })
      .expect(201);
    return response.body as { id: string; name: string };
  }

  async function createProduct(
    name: string,
    category: string,
    subcategoryId: string | null = null,
  ): Promise<Product> {
    const product = await productsRepository.save(
      productsRepository.create({
        name,
        category,
        subcategoryId,
        basePrice: 1500,
        imageUrl: 'http://localhost/teste.png',
        imageKey: 'teste.png',
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  it('subcategoria criada aparece dentro da categoria no GET /categories', async () => {
    const cabos = await createCategory('E2E Cabos');
    await createSubcategory(cabos.id, 'Xiaomi');
    await createSubcategory(cabos.id, 'iPhone');

    const response = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .expect(200);

    const listed = response.body.find(
      (category: Category) => category.id === cabos.id,
    );
    expect(
      listed.subcategories.map(({ name }: { name: string }) => name),
    ).toEqual(['iPhone', 'Xiaomi']);
  });

  it('exige login para criar subcategoria (401)', async () => {
    const cabos = await createCategory('E2E Cabos Sem Login');

    await request(app.getHttpServer())
      .post(`/api/v1/categories/${cabos.id}/subcategories`)
      .send({ name: 'Samsung' })
      .expect(401);
  });

  it('recusa nome repetido na mesma categoria (409), mas aceita em outra', async () => {
    const cabos = await createCategory('E2E Cabos Repetido');
    const capas = await createCategory('E2E Capas Repetido');
    await createSubcategory(cabos.id, 'Samsung');

    await request(app.getHttpServer())
      .post(`/api/v1/categories/${cabos.id}/subcategories`)
      .set('Authorization', authorization)
      .send({ name: 'samsung' })
      .expect(409);
    await createSubcategory(capas.id, 'Samsung');
  });

  it('renomeia e exclui a subcategoria sem uso', async () => {
    const cabos = await createCategory('E2E Cabos Renomear');
    const typeC = await createSubcategory(cabos.id, 'Type C');

    const renamed = await request(app.getHttpServer())
      .patch(`/api/v1/categories/${cabos.id}/subcategories/${typeC.id}`)
      .set('Authorization', authorization)
      .send({ name: 'Type-C' })
      .expect(200);
    expect(renamed.body).toMatchObject({ id: typeC.id, name: 'Type-C' });

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${cabos.id}/subcategories/${typeC.id}`)
      .set('Authorization', authorization)
      .expect(204);
  });

  it('recusa excluir subcategoria usada por produto (409)', async () => {
    const cabos = await createCategory('E2E Cabos Em Uso');
    const typeC = await createSubcategory(cabos.id, 'Type-C');
    await createProduct('Cabo Type-C 1m', cabos.name, typeC.id);

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${cabos.id}/subcategories/${typeC.id}`)
      .set('Authorization', authorization)
      .expect(409);
  });

  it('produto recebe a subcategoria pelo PATCH e a devolve com o nome', async () => {
    const cabos = await createCategory('E2E Cabos Patch');
    const typeC = await createSubcategory(cabos.id, 'Type-C');
    const product = await createProduct('Cabo E2E', cabos.name);

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/products/${product.id}`)
      .set('Authorization', authorization)
      .field('subcategoryId', typeC.id)
      .expect(200);

    expect(response.body).toMatchObject({
      category: cabos.name,
      subcategoryId: typeC.id,
      subcategory: 'Type-C',
    });
  });

  it('recusa subcategoria de outra categoria no produto (400)', async () => {
    const cabos = await createCategory('E2E Cabos Outra');
    const capas = await createCategory('E2E Capas Outra');
    const deCapas = await createSubcategory(capas.id, 'Silicone');
    const product = await createProduct('Cabo E2E Outra', cabos.name);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${product.id}`)
      .set('Authorization', authorization)
      .field('subcategoryId', deCapas.id)
      .expect(400);
  });

  it('filtra por categoria e por categoria + subcategoria, no ERP e no catálogo', async () => {
    const cabos = await createCategory('E2E Cabos Filtro');
    const typeC = await createSubcategory(cabos.id, 'Type-C');
    const iphone = await createSubcategory(cabos.id, 'iPhone');
    const semSub = await createProduct('Cabo genérico', cabos.name);
    const doTypeC = await createProduct('Cabo Type-C', cabos.name, typeC.id);
    await createProduct('Cabo Lightning', cabos.name, iphone.id);

    const byCategory = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ category: cabos.name })
      .expect(200);
    expect(byCategory.body).toHaveLength(3);
    expect(byCategory.body.map((p: Product) => p.id)).toContain(semSub.id);

    for (const path of ['/api/v1/products', '/api/v1/catalog/products']) {
      const byPair = await request(app.getHttpServer())
        .get(path)
        .query({ category: cabos.name, subcategoryId: typeC.id })
        .expect(200);
      expect(byPair.body.map((p: Product) => p.id)).toEqual([doTypeC.id]);
      expect(byPair.body[0]).toMatchObject({ subcategory: 'Type-C' });
    }
  });

  it('recusa subcategoryId que não é UUID no filtro (400)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/catalog/products')
      .query({ subcategoryId: 'nao-e-uuid' })
      .expect(400);
  });
});
