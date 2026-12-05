import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import {
  STORE_SETTINGS_ID,
  StoreSettings,
} from '../src/store/entities/store-settings.entity.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

// Quarta-feira, 18/11/2026, no horário de São Paulo (UTC-3).
const WEDNESDAY_10H = new Date('2026-11-18T10:00:00-03:00');
const WEDNESDAY_18H30 = new Date('2026-11-18T18:30:00-03:00');
const SUNDAY_11H = new Date('2026-11-22T11:00:00-03:00');

const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  opensAt: '09:00',
  closesAt: '18:00',
}));

describe('StoreController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let storeRepository: Repository<StoreSettings>;
  // A loja é uma linha só, compartilhada com o banco de dev: o teste guarda
  // como ela estava e devolve no fim.
  let originalSettings: StoreSettings;

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    testUser = await createTestUser(moduleFixture);
    authorization = await loginAs(app, testUser);

    storeRepository = moduleFixture.get(getRepositoryToken(StoreSettings));
    originalSettings = (await storeRepository.findOneBy({
      id: STORE_SETTINGS_ID,
    }))!;
  });

  beforeEach(async () => {
    // Horário conhecido em todos os testes, qualquer que seja o do banco.
    await storeRepository.update(STORE_SETTINGS_ID, {
      openingHours: MONDAY_TO_SATURDAY,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await storeRepository.save(originalSettings);
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  // Só o relógio do Date é simulado: timers de verdade para o HTTP e o banco.
  function setNow(date: Date) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(date);
  }

  describe('GET /api/v1/store', () => {
    it('em expediente: aberta, com o fechamento de hoje, sem login (200)', async () => {
      setNow(WEDNESDAY_10H);

      const response = await request(app.getHttpServer())
        .get('/api/v1/store')
        .expect(200);

      expect(response.body).toMatchObject({
        isOpen: true,
        todayOpensAt: '09:00',
        todayClosesAt: '18:00',
        openingHours: MONDAY_TO_SATURDAY,
      });
      expect(response.body).not.toHaveProperty('id');
    });

    it('fora do expediente: fechada (200)', async () => {
      setNow(WEDNESDAY_18H30);

      const response = await request(app.getHttpServer())
        .get('/api/v1/store')
        .expect(200);

      expect(response.body).toMatchObject({
        isOpen: false,
        todayClosesAt: '18:00',
      });
    });

    it('dia sem atendimento: fechada e sem horário de hoje (200)', async () => {
      setNow(SUNDAY_11H);

      const response = await request(app.getHttpServer())
        .get('/api/v1/store')
        .expect(200);

      expect(response.body).toMatchObject({
        isOpen: false,
        todayOpensAt: null,
        todayClosesAt: null,
      });
    });
  });

  describe('PATCH /api/v1/store', () => {
    it('campo alterado: o GET do catálogo recebe o novo valor (200)', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/store')
        .set('Authorization', authorization)
        .send({ newArrivalsNotice: '  Novidades toda segunda!  ' })
        .expect(200)
        .expect(({ body }) =>
          expect(body.newArrivalsNotice).toBe('Novidades toda segunda!'),
        );

      const response = await request(app.getHttpServer())
        .get('/api/v1/store')
        .expect(200);
      expect(response.body.newArrivalsNotice).toBe('Novidades toda segunda!');
    });

    it('null esconde o bloco e o resto continua igual (200)', async () => {
      const before = await storeRepository.findOneBy({ id: STORE_SETTINGS_ID });

      const response = await request(app.getHttpServer())
        .patch('/api/v1/store')
        .set('Authorization', authorization)
        .send({ warrantyTitle: null })
        .expect(200);

      expect(response.body).toMatchObject({
        warrantyTitle: null,
        stockLocation: before!.stockLocation,
        pickupAddress: before!.pickupAddress,
      });
    });

    it('troca o horário e o "aberta agora" segue o novo horário (200)', async () => {
      setNow(WEDNESDAY_18H30);

      const response = await request(app.getHttpServer())
        .patch('/api/v1/store')
        .set('Authorization', authorization)
        .send({
          openingHours: [{ weekday: 3, opensAt: '12:00', closesAt: '20:00' }],
        })
        .expect(200);

      expect(response.body).toMatchObject({
        isOpen: true,
        todayClosesAt: '20:00',
        openingHours: [{ weekday: 3, opensAt: '12:00', closesAt: '20:00' }],
      });
    });

    it.each([
      [
        'fechamento antes da abertura',
        { openingHours: [{ weekday: 1, opensAt: '18:00', closesAt: '09:00' }] },
      ],
      [
        'horário fora do formato',
        { openingHours: [{ weekday: 1, opensAt: '9h', closesAt: '18:00' }] },
      ],
      ['texto vazio', { stockLocation: '' }],
      ['campo desconhecido', { whatsappNumber: '5511999999999' }],
    ])('recusa %s sem mudar nada (400)', async (_, body) => {
      const before = await storeRepository.findOneBy({ id: STORE_SETTINGS_ID });

      await request(app.getHttpServer())
        .patch('/api/v1/store')
        .set('Authorization', authorization)
        .send(body)
        .expect(400);

      const after = await storeRepository.findOneBy({ id: STORE_SETTINGS_ID });
      expect(after).toEqual(before);
    });

    it('exige login (401)', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/store')
        .send({ stockLocation: 'Sem login' })
        .expect(401);
    });
  });
});
