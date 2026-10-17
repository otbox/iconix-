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

describe('CategoriesController (e2e)', () => {
  let app: INestApplication<App>;
  let categoriesRepository: Repository<Category>;
  const createdCategoryIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    categoriesRepository = moduleFixture.get(getRepositoryToken(Category));
  });

  afterEach(async () => {
    if (createdCategoryIds.length > 0) {
      await categoriesRepository.delete(createdCategoryIds);
      createdCategoryIds.length = 0;
    }
  });

  afterAll(async () => {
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
      .send({ name: 'tenis' })
      .expect(409);
  });

  it('rejeita payload sem nome (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .send({})
      .expect(400);
  });
});
