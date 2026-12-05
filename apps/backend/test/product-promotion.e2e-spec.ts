import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { Product } from '../src/products/entities/product.entity.js';
import {
  PROMOTION_FIXED_MESSAGE,
  PROMOTION_PERIOD_MESSAGE,
} from '../src/products/promotion.util.js';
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

// Dias simulados no horário da loja (São Paulo, UTC−3).
const NOV_05 = new Date('2026-11-05T12:00:00-03:00');
const NOV_11 = new Date('2026-11-11T09:00:00-03:00');

const TWENTY_PERCENT = {
  type: 'percent',
  value: 20,
  startsOn: '2026-11-01',
  endsOn: '2026-11-10',
};

// Promoção por produto com período (#243). Só o relógio (Date) é simulado:
// o preço em vigor é calculado na leitura, sem job.
describe('Promoção do produto (e2e)', () => {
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
    vi.useRealTimers();
    if (createdProductIds.length > 0) {
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  function simulateNow(date: Date) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(date);
  }

  async function createProduct(basePrice = '10000'): Promise<string> {
    const created = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', authorization)
      .field('name', 'Caixinha de Som BT')
      .field('category', 'Bebidas')
      .field('basePrice', basePrice)
      .attach('image', VALID_PNG, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .expect(201);
    createdProductIds.push(created.body.id);
    return created.body.id as string;
  }

  function putPromotion(id: string, body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .put(`/api/v1/products/${id}/promotion`)
      .set('Authorization', authorization)
      .send(body);
  }

  async function findIn(path: string, id: string) {
    const list = await request(app.getHttpServer()).get(path).expect(200);
    return list.body.find((item: { id: string }) => item.id === id);
  }

  it('20% de 01/11 a 10/11 num produto de R$ 100: em 05/11 o catálogo e o ERP recebem R$ 80', async () => {
    const id = await createProduct();
    await putPromotion(id, TWENTY_PERCENT).expect(200);

    simulateNow(NOV_05);
    expect(await findIn('/api/v1/catalog/products', id)).toMatchObject({
      basePrice: 8000,
      pixPrice: 8000,
      originalPrice: 10000,
      promotionEndsAt: '2026-11-11T02:59:59.999Z',
    });
    expect(await findIn('/api/v1/products', id)).toMatchObject({
      basePrice: 8000,
      originalPrice: 10000,
      promotion: { ...TWENTY_PERCENT, status: 'active' },
    });
  });

  it('em 11/11 volta a R$ 100 sem originalPrice', async () => {
    const id = await createProduct();
    await putPromotion(id, TWENTY_PERCENT).expect(200);

    simulateNow(NOV_11);
    expect(await findIn('/api/v1/catalog/products', id)).toMatchObject({
      basePrice: 10000,
      pixPrice: 10000,
      originalPrice: null,
      promotionEndsAt: null,
    });
  });

  it('encerrar a promoção volta ao preço normal na hora', async () => {
    const id = await createProduct();
    await putPromotion(id, TWENTY_PERCENT).expect(200);

    simulateNow(NOV_05);
    const ended = await request(app.getHttpServer())
      .delete(`/api/v1/products/${id}/promotion`)
      .set('Authorization', authorization)
      .expect(200);
    expect(ended.body).toMatchObject({
      basePrice: 10000,
      originalPrice: null,
      promotion: null,
    });
    expect(await findIn('/api/v1/catalog/products', id)).toMatchObject({
      basePrice: 10000,
      originalPrice: null,
    });
  });

  it('desconto fixo maior que o preço → 400', async () => {
    const id = await createProduct();
    const response = await putPromotion(id, {
      ...TWENTY_PERCENT,
      type: 'fixed',
      value: 15000,
    }).expect(400);
    expect(response.body.message).toBe(PROMOTION_FIXED_MESSAGE);
  });

  it('fim antes do início → 400, sem gravar', async () => {
    const id = await createProduct();
    const response = await putPromotion(id, {
      ...TWENTY_PERCENT,
      startsOn: '2026-11-10',
      endsOn: '2026-11-01',
    }).expect(400);
    expect(response.body.message).toBe(PROMOTION_PERIOD_MESSAGE);
    expect(await findIn('/api/v1/products', id)).toMatchObject({
      promotion: null,
    });
  });

  it('sem login → 401', async () => {
    const id = await createProduct();
    await request(app.getHttpServer())
      .put(`/api/v1/products/${id}/promotion`)
      .send(TWENTY_PERCENT)
      .expect(401);
  });
});
