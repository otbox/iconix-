import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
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

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const REFUSED_PRODUCT_ID = '99999999-9999-4999-8999-999999999999';

type ReceivedSale = {
  id: string;
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  [field: string]: unknown;
};

/**
 * Backend principal simulado: aceita o POST /api/v1/sales como o de verdade
 * (o mesmo id não baixa o estoque de novo), recusa um produto "apagado" com
 * 404 e, fora do ar, derruba a conexão sem responder.
 */
function startFakeBackend() {
  const state = {
    online: false,
    stock: new Map([[PRODUCT_ID, 10]]),
    received: [] as ReceivedSale[],
    accepted: new Set<string>(),
  };
  const server: Server = createServer((req, res) => {
    if (!state.online) {
      req.socket.destroy();
      return;
    }
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    req.on('end', () => {
      const sale = JSON.parse(raw) as ReceivedSale;
      state.received.push(sale);
      res.setHeader('Content-Type', 'application/json');
      if (sale.items.some((item) => item.productId === REFUSED_PRODUCT_ID)) {
        res.statusCode = 404;
        res.end(
          JSON.stringify({
            message: `Produto não encontrado: ${REFUSED_PRODUCT_ID}.`,
          }),
        );
        return;
      }
      const created = !state.accepted.has(sale.id);
      if (created) {
        state.accepted.add(sale.id);
        for (const item of sale.items) {
          state.stock.set(
            item.productId,
            (state.stock.get(item.productId) ?? 0) - item.quantity,
          );
        }
      }
      res.statusCode = created ? 201 : 200;
      res.end(JSON.stringify({ ...sale, stockWarnings: [] }));
    });
  });
  return { server, state };
}

function buildSale(overrides: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    number: 'OFF-0001',
    items: [
      {
        productId: PRODUCT_ID,
        name: 'Caixinha de Som BT',
        quantity: 2,
        unitPrice: 10000,
      },
    ],
    paymentMethod: 'cash',
    receivedAmount: 20000,
    soldAt: '2026-11-18T13:00:00.000Z',
    operatorId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    operatorName: 'Esposa do Sergio',
    ...overrides,
  };
}

async function startApp(databasePath: string): Promise<INestApplication<App>> {
  process.env.LOCAL_DB_PATH = databasePath;
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

describe('Vendas da API local e sincronização (e2e)', () => {
  let backend: ReturnType<typeof startFakeBackend>;
  let app: INestApplication<App> | null = null;

  beforeAll(async () => {
    backend = startFakeBackend();
    await new Promise<void>((resolve) =>
      backend.server.listen(0, '127.0.0.1', resolve),
    );
    const { port } = backend.server.address() as AddressInfo;
    process.env.BACKEND_URL = `http://127.0.0.1:${port}`;
    process.env.SYNC_INTERVAL_MS = '100';
  });

  afterEach(async () => {
    await app?.close();
    app = null;
    backend.state.online = false;
    backend.state.stock.set(PRODUCT_ID, 10);
    backend.state.received.length = 0;
    backend.state.accepted.clear();
  });

  afterAll(async () => {
    await new Promise((resolve) => backend.server.close(resolve));
  });

  it('sem internet, grava a venda com todos os campos e synced=false', async () => {
    app = await startApp(':memory:');
    const sale = buildSale();

    const response = await request(app.getHttpServer())
      .post('/sales')
      .send(sale)
      .expect(201);

    expect(response.body).toMatchObject({
      id: sale.id,
      number: 'OFF-0001',
      subtotal: 20000,
      discount: 0,
      total: 20000,
      paymentMethod: 'cash',
      receivedAmount: 20000,
      changeAmount: 0,
      operatorName: 'Esposa do Sergio',
      soldAt: '2026-11-18T13:00:00.000Z',
      synced: false,
      stockWarnings: [],
    });
    const pending = await request(app.getHttpServer())
      .get('/sales?synced=false')
      .expect(200);
    expect(pending.body.map((s: { id: string }) => s.id)).toEqual([sale.id]);
  });

  it('quando o backend volta, a venda vai sozinha e o estoque baixa uma vez', async () => {
    app = await startApp(':memory:');
    const sale = buildSale();
    await request(app.getHttpServer()).post('/sales').send(sale).expect(201);

    backend.state.online = true;
    await vi.waitFor(
      async () => {
        const pending = await request(app!.getHttpServer()).get(
          '/sales?synced=false',
        );
        expect(pending.body).toEqual([]);
      },
      { timeout: 3000, interval: 50 },
    );
    // Mais rodadas da fila e o mesmo id de novo não baixam o estoque outra vez.
    await request(app.getHttpServer()).post('/sales').send(sale).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(backend.state.stock.get(PRODUCT_ID)).toBe(8);
    expect(backend.state.received[0]).toEqual({
      id: sale.id,
      items: [{ productId: PRODUCT_ID, quantity: 2, unitPrice: 10000 }],
      paymentMethod: 'cash',
      receivedAmount: 20000,
      soldAt: '2026-11-18T13:00:00.000Z',
      operatorId: sale.operatorId,
    });
  });

  it('com o backend no ar, a venda já volta enviada', async () => {
    backend.state.online = true;
    app = await startApp(':memory:');

    const response = await request(app.getHttpServer())
      .post('/sales')
      .send(buildSale({ paymentMethod: 'card', receivedAmount: undefined }))
      .expect(201);

    expect(response.body).toMatchObject({
      synced: true,
      paymentMethod: 'card',
      receivedAmount: null,
    });
  });

  it('a venda recusada guarda o motivo e as outras seguem', async () => {
    app = await startApp(':memory:');
    const refused = buildSale({
      soldAt: '2026-11-18T10:00:00.000Z',
      items: [{ productId: REFUSED_PRODUCT_ID, quantity: 1, unitPrice: 500 }],
      receivedAmount: 500,
    });
    const accepted = buildSale({
      number: 'OFF-0002',
      soldAt: '2026-11-18T11:00:00.000Z',
    });
    await request(app.getHttpServer()).post('/sales').send(refused).expect(201);
    await request(app.getHttpServer())
      .post('/sales')
      .send(accepted)
      .expect(201);

    backend.state.online = true;
    const summary = await request(app.getHttpServer())
      .post('/sales/sync')
      .expect(200);

    expect(summary.body).toMatchObject({
      sent: 1,
      refused: [
        {
          number: 'OFF-0001',
          reason: `Produto não encontrado: ${REFUSED_PRODUCT_ID}.`,
        },
      ],
    });
    const pending = await request(app.getHttpServer())
      .get('/sales?synced=false')
      .expect(200);
    expect(pending.body).toEqual([
      expect.objectContaining({
        id: refused.id,
        lastSyncError: `Produto não encontrado: ${REFUSED_PRODUCT_ID}.`,
      }),
    ]);
  });

  it('o mesmo id duas vezes grava uma venda só', async () => {
    app = await startApp(':memory:');
    const sale = buildSale();

    await request(app.getHttpServer()).post('/sales').send(sale).expect(201);
    await request(app.getHttpServer()).post('/sales').send(sale).expect(200);

    const all = await request(app.getHttpServer()).get('/sales').expect(200);
    expect(all.body).toHaveLength(1);
  });

  it.each([
    ['forma de pagamento desconhecida', { paymentMethod: 'boleto' }],
    ['sem o número OFF-NNNN', { number: undefined }],
    [
      'valor em reais',
      { items: [{ productId: PRODUCT_ID, quantity: 1, unitPrice: 9.9 }] },
    ],
    ['campo a mais', { total: 31.8 }],
  ])('recusa %s com 400, sem gravar', async (_case, overrides) => {
    app = await startApp(':memory:');

    await request(app.getHttpServer())
      .post('/sales')
      .send(buildSale(overrides))
      .expect(400);

    const all = await request(app.getHttpServer()).get('/sales').expect(200);
    expect(all.body).toEqual([]);
  });

  it('sobe com as vendas antigas da tabela `sale` no arquivo, sem travar', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pdv-local-api-'));
    const file = join(dir, 'pdv-local.sqlite');
    // A tabela como a versão anterior criava: total em reais, items em texto.
    const legacy = new Database(file);
    legacy.exec(
      `CREATE TABLE "sale" ("id" varchar PRIMARY KEY NOT NULL, "items" text NOT NULL, "total" real NOT NULL, "synced" boolean NOT NULL DEFAULT (0), "createdAt" datetime NOT NULL DEFAULT (datetime('now')));
       INSERT INTO "sale" ("id", "items", "total") VALUES ('old-1', '[]', 31.8);`,
    );
    legacy.close();

    try {
      app = await startApp(file);
      await request(app.getHttpServer())
        .post('/sales')
        .send(buildSale())
        .expect(201);
      await app.close();
      app = null;

      const check = new Database(file, { readonly: true });
      expect(check.prepare('SELECT total FROM "sale"').all()).toEqual([
        { total: 31.8 },
      ]);
      expect(
        check.prepare('SELECT COUNT(*) AS n FROM "pdv_sales"').get(),
      ).toEqual({ n: 1 });
      check.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
