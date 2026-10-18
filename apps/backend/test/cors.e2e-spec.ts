import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';

describe('CORS (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['ERP', 'http://localhost:5174'],
    ['Catalog', 'http://localhost:5175'],
    ['PDV Local API', 'http://localhost:3001'],
  ])('permite requisições vindas do %s (%s)', async (_label, origin) => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/products')
      .set('Origin', origin)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(origin);
  });

  it('aceita credenciais, para o cookie de refresh do ERP', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/products')
      .set('Origin', 'http://localhost:5174')
      .expect(200);

    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('não permite requisições de origens não autorizadas', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/products')
      .set('Origin', 'http://evil.example.com')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
