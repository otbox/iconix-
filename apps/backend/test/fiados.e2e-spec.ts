import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { Fiado } from '../src/fiados/entities/fiado.entity.js';
import { storeDateKey } from '../src/stock/store-date.util.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

// Dia da loja deslocado em dias, AAAA-MM-DD.
function storeDay(offsetDays: number): string {
  return storeDateKey(new Date(Date.now() + offsetDays * 86_400_000));
}

describe('FiadosController (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let testUser: TestUser;
  let authorization: string;
  let fiadosRepository: Repository<Fiado>;
  const createdIds: string[] = [];

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    testUser = await createTestUser(moduleFixture);
    authorization = await loginAs(app, testUser);
    fiadosRepository = moduleFixture.get(getRepositoryToken(Fiado));
  });

  afterEach(async () => {
    if (createdIds.length > 0) {
      await fiadosRepository.delete(createdIds);
      createdIds.length = 0;
    }
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, testUser);
    await app.close();
  });

  async function createFiado(body: Record<string, unknown>) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/fiados')
      .set('Authorization', authorization)
      .send(body)
      .expect(201);
    createdIds.push(response.body.id);
    return response.body as { id: string };
  }

  async function idsFor(filter: string): Promise<string[]> {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/fiados?filter=${filter}`)
      .set('Authorization', authorization)
      .expect(200);
    return response.body.map((fiado: Fiado) => fiado.id);
  }

  it('exige login (401)', async () => {
    await request(app.getHttpServer()).get('/api/v1/fiados').expect(401);
  });

  it('fiado criado aparece como pendente (201)', async () => {
    const created = await createFiado({
      customerName: 'Cliente e2e pendente',
      amount: 4590,
      dueDate: storeDay(7),
      note: 'Pão e leite',
    });

    expect(created).toMatchObject({
      customerName: 'Cliente e2e pendente',
      amount: 4590,
      status: 'pending',
      paidAt: null,
      overdue: false,
    });
    await expect(idsFor('pending')).resolves.toContain(created.id);
  });

  it('fiado que vence hoje aparece em "dueToday"', async () => {
    const created = await createFiado({
      customerName: 'Cliente e2e hoje',
      amount: 1000,
      dueDate: storeDay(0),
    });

    await expect(idsFor('dueToday')).resolves.toContain(created.id);
    await expect(idsFor('overdue')).resolves.not.toContain(created.id);
  });

  it('fiado com data passada aparece em "overdue"', async () => {
    const created = await createFiado({
      customerName: 'Cliente e2e atrasado',
      amount: 1000,
      dueDate: storeDay(-3),
    });

    await expect(idsFor('overdue')).resolves.toContain(created.id);
    await expect(idsFor('dueToday')).resolves.not.toContain(created.id);
  });

  it('marcado como pago sai dos pendentes (200)', async () => {
    const created = await createFiado({
      customerName: 'Cliente e2e pago',
      amount: 1000,
      dueDate: storeDay(-1),
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/fiados/${created.id}/pago`)
      .set('Authorization', authorization)
      .expect(200);

    expect(response.body).toMatchObject({ status: 'paid', overdue: false });
    expect(response.body.paidAt).toEqual(expect.any(String));
    await expect(idsFor('pending')).resolves.not.toContain(created.id);
    await expect(idsFor('overdue')).resolves.not.toContain(created.id);
    await expect(idsFor('paid')).resolves.toContain(created.id);
  });

  it('lista pela data prevista', async () => {
    const later = await createFiado({
      customerName: 'Cliente e2e depois',
      amount: 1000,
      dueDate: storeDay(10),
    });
    const sooner = await createFiado({
      customerName: 'Cliente e2e antes',
      amount: 1000,
      dueDate: storeDay(9),
    });

    const ids = await idsFor('pending');
    expect(ids.indexOf(sooner.id)).toBeLessThan(ids.indexOf(later.id));
  });

  it.each([0, -500])('recusa valor %s (400)', async (amount) => {
    await request(app.getHttpServer())
      .post('/api/v1/fiados')
      .set('Authorization', authorization)
      .send({ customerName: 'Cliente', amount, dueDate: storeDay(1) })
      .expect(400);
  });

  it('recusa filtro desconhecido (400)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/fiados?filter=todos')
      .set('Authorization', authorization)
      .expect(400);
  });

  it('pagar id inexistente responde 404', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/fiados/00000000-0000-4000-8000-000000000000/pago')
      .set('Authorization', authorization)
      .expect(404);
  });
});
