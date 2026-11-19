import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendClient, type SendResult } from '../sync/backend-client.js';
import { EXAMPLE_PRODUCT_REASON, SyncService } from '../sync/sync.service.js';
import type { CreateSaleDto } from './dto/create-sale.dto.js';
import { Sale } from './sale.entity.js';
import { SalesModule } from './sales.module.js';
import { SalesService } from './sales.service.js';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const OPERATOR_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let sequence = 0;
function buildSale(overrides: Partial<CreateSaleDto> = {}): CreateSaleDto {
  sequence += 1;
  return {
    id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(sequence).padStart(12, '0')}`,
    number: `OFF-${String(sequence).padStart(4, '0')}`,
    items: [
      {
        productId: PRODUCT_ID,
        name: 'Caixinha de Som BT',
        quantity: 2,
        unitPrice: 10000,
      },
    ],
    paymentMethod: 'cash',
    receivedAmount: 25000,
    discount: 1000,
    soldAt: `2026-11-18T13:00:${String(sequence % 60).padStart(2, '0')}.000Z`,
    operatorId: OPERATOR_ID,
    operatorName: 'Esposa do Sergio',
    ...overrides,
  };
}

// Banco SQLite em memória de verdade; só o backend é simulado.
describe('SalesService e SyncService', () => {
  let moduleRef: TestingModule;
  let sales: SalesService;
  let sync: SyncService;
  let repository: Repository<Sale>;
  let sendSale: ReturnType<typeof vi.fn<BackendClient['sendSale']>>;

  beforeEach(async () => {
    sendSale = vi.fn<BackendClient['sendSale']>(
      async (): Promise<SendResult> => ({ status: 'notSent' }),
    );
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Sale],
          synchronize: true,
        }),
        SalesModule,
      ],
    })
      .overrideProvider(BackendClient)
      .useValue({ sendSale })
      .compile();
    sales = moduleRef.get(SalesService);
    sync = moduleRef.get(SyncService);
    repository = moduleRef.get(getRepositoryToken(Sale));
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  describe('register', () => {
    it('sem o backend, grava a venda com todos os campos e synced=false', async () => {
      const dto = buildSale();

      const { sale, created, stockWarnings } = await sales.register(dto);

      expect(created).toBe(true);
      expect(stockWarnings).toEqual([]);
      expect(sale).toMatchObject({
        id: dto.id,
        number: dto.number,
        items: [
          {
            productId: PRODUCT_ID,
            name: 'Caixinha de Som BT',
            quantity: 2,
            unitPrice: 10000,
          },
        ],
        subtotal: 20000,
        discount: 1000,
        total: 19000,
        paymentMethod: 'cash',
        receivedAmount: 25000,
        changeAmount: 6000,
        operatorId: OPERATOR_ID,
        operatorName: 'Esposa do Sergio',
        synced: false,
        lastSyncError: null,
      });
      expect(sale.soldAt.toISOString()).toBe(dto.soldAt);
      expect(sendSale).toHaveBeenCalledOnce();
      // O envio na hora tem tempo curto: o caixa espera no máximo 4 s.
      expect(sendSale.mock.calls[0][1]).toBeLessThan(4000);
    });

    it('com o backend no ar, a venda já volta enviada e com os avisos de estoque', async () => {
      const warning = {
        productId: PRODUCT_ID,
        name: 'Caixinha de Som BT',
        stockQuantity: -1,
      };
      sendSale.mockResolvedValueOnce({
        status: 'sent',
        stockWarnings: [warning],
      });

      const { sale, stockWarnings } = await sales.register(buildSale());

      expect(sale.synced).toBe(true);
      expect(sale.syncedAt).toBeInstanceOf(Date);
      expect(stockWarnings).toEqual([warning]);
      await expect(sales.findAll(false)).resolves.toEqual([]);
    });

    it('no Pix e no cartão, não guarda recebido nem troco', async () => {
      const { sale } = await sales.register(
        buildSale({ paymentMethod: 'pix', receivedAmount: 50000 }),
      );

      expect(sale).toMatchObject({
        paymentMethod: 'pix',
        receivedAmount: null,
        changeAmount: null,
      });
    });

    it('o mesmo id duas vezes grava uma venda só', async () => {
      const dto = buildSale();

      await sales.register(dto);
      const retry = await sales.register(dto);

      expect(retry.created).toBe(false);
      await expect(repository.count()).resolves.toBe(1);
      expect(sendSale).toHaveBeenCalledOnce();
    });

    it('aceita a pendente antiga do navegador, sem nome nem operador', async () => {
      const { sale } = await sales.register(
        buildSale({
          items: [{ productId: PRODUCT_ID, quantity: 1, unitPrice: 500 }],
          discount: undefined,
          operatorId: undefined,
          operatorName: undefined,
        }),
      );

      expect(sale).toMatchObject({
        items: [{ productId: PRODUCT_ID, name: null }],
        operatorId: null,
        operatorName: null,
        discount: 0,
      });
    });

    it('recusa desconto maior que o subtotal com 400, sem gravar', async () => {
      await expect(
        sales.register(buildSale({ discount: 20001 })),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(repository.count()).resolves.toBe(0);
      expect(sendSale).not.toHaveBeenCalled();
    });
  });

  describe('syncPending', () => {
    it('quando o backend volta, envia da mais antiga para a mais nova e marca synced', async () => {
      const older = buildSale({ soldAt: '2026-11-18T10:00:00.000Z' });
      const newer = buildSale({ soldAt: '2026-11-18T11:00:00.000Z' });
      await sales.register(newer);
      await sales.register(older);
      sendSale.mockClear();
      sendSale.mockResolvedValue({ status: 'sent', stockWarnings: [] });

      const summary = await sync.syncPending({ includeRefused: false });

      expect(summary).toMatchObject({ sent: 2, notSent: 0, refused: [] });
      expect(sendSale.mock.calls.map(([sale]) => sale.id)).toEqual([
        older.id,
        newer.id,
      ]);
      await expect(sales.findAll(false)).resolves.toEqual([]);

      // Já enviadas, não vão de novo: o estoque do backend baixa uma vez.
      await sync.syncPending({ includeRefused: false });
      expect(sendSale).toHaveBeenCalledTimes(2);
    });

    it('a venda recusada guarda o motivo, sai do automático e as outras seguem', async () => {
      const refused = buildSale({ soldAt: '2026-11-18T10:00:00.000Z' });
      const accepted = buildSale({ soldAt: '2026-11-18T11:00:00.000Z' });
      await sales.register(refused);
      await sales.register(accepted);
      sendSale.mockClear();
      sendSale
        .mockResolvedValueOnce({
          status: 'refused',
          reason: 'Produto não encontrado: x.',
        })
        .mockResolvedValueOnce({ status: 'sent', stockWarnings: [] });

      const summary = await sync.syncPending({ includeRefused: false });

      expect(summary).toMatchObject({
        sent: 1,
        refused: [
          { number: refused.number, reason: 'Produto não encontrado: x.' },
        ],
      });
      const saved = await repository.findOneByOrFail({ id: refused.id });
      expect(saved).toMatchObject({
        synced: false,
        lastSyncError: 'Produto não encontrado: x.',
      });

      // O automático não tenta de novo; o "Reenviar pendentes" tenta.
      sendSale.mockClear();
      await sync.syncPending({ includeRefused: false });
      expect(sendSale).not.toHaveBeenCalled();
      sendSale.mockResolvedValueOnce({ status: 'sent', stockWarnings: [] });
      await sync.syncPending({ includeRefused: true });
      expect(sendSale).toHaveBeenCalledOnce();
      await expect(
        repository.findOneByOrFail({ id: refused.id }),
      ).resolves.toMatchObject({ synced: true, lastSyncError: null });
    });

    it('sem resposta, para na primeira e conta as que continuam pendentes', async () => {
      await sales.register(buildSale());
      await sales.register(buildSale());
      sendSale.mockClear();

      const summary = await sync.syncPending({ includeRefused: false });

      expect(summary).toMatchObject({ sent: 0, notSent: 2 });
      expect(sendSale).toHaveBeenCalledOnce();
      await expect(sales.findAll(false)).resolves.toHaveLength(2);
    });

    it('a venda com produto de exemplo fica só no caixa e sai dos pendentes', async () => {
      const { sale } = await sales.register(
        buildSale({
          items: [{ productId: 'example-tr-108', quantity: 1, unitPrice: 100 }],
          discount: 0,
        }),
      );

      expect(sendSale).not.toHaveBeenCalled();
      expect(sale).toMatchObject({
        localOnly: true,
        lastSyncError: EXAMPLE_PRODUCT_REASON,
      });
      await expect(sales.findAll(false)).resolves.toEqual([]);
      await expect(sales.findAll()).resolves.toHaveLength(1);
    });
  });
});
