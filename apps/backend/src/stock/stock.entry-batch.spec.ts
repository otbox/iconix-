import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import { SuppliersService } from '../suppliers/suppliers.service.js';
import { CreateStockEntryBatchDto } from './dto/create-stock-entry-batch.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockSettingsService } from './stock-settings.service.js';
import { StockService } from './stock.service.js';

const PILHA_ID = '11111111-1111-4111-8111-111111111111';
const CABO_ID = '44444444-4444-4444-8444-444444444444';
const SUPPLIER = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Distrib. Elétrica',
  phone: null,
};

type StoredProduct = Pick<
  Product,
  | 'id'
  | 'code'
  | 'barcode'
  | 'stockQuantity'
  | 'costPrice'
  | 'minStock'
  | 'idealStock'
  | 'location'
  | 'sublocation'
  | 'supplierId'
>;

// Entrada por leitura (#308): o lote inteiro numa transação.
describe('StockService.registerEntryBatch', () => {
  let service: StockService;
  // Banco em memória; a transação trabalha numa cópia e só a grava no fim,
  // como o rollback do Postgres.
  let products: Map<string, StoredProduct>;
  let movements: Array<Record<string, unknown>>;

  function matches(product: StoredProduct, where: Record<string, unknown>) {
    return Object.entries(where).every(
      ([key, value]) => product[key as keyof StoredProduct] === value,
    );
  }

  beforeEach(async () => {
    products = new Map([
      [
        PILHA_ID,
        {
          id: PILHA_ID,
          code: 'Y5ZQC',
          barcode: '7891033481026',
          stockQuantity: 10,
          costPrice: 300,
          minStock: 0,
          idealStock: 0,
          location: null,
          sublocation: null,
          supplierId: SUPPLIER.id,
        },
      ],
      [
        CABO_ID,
        {
          id: CABO_ID,
          code: 'K7P2Q',
          barcode: null,
          stockQuantity: 2,
          costPrice: 0,
          minStock: 0,
          idealStock: 0,
          location: null,
          sublocation: null,
          supplierId: null,
        },
      ],
    ]);
    movements = [];

    const dataSource = {
      transaction: vi.fn(async (work) => {
        const draft = new Map(
          [...products].map(([id, product]) => [id, { ...product }]),
        );
        const draftMovements: Array<Record<string, unknown>> = [];
        const find = (where: Record<string, unknown>) =>
          [...draft.values()].find((product) => matches(product, where)) ??
          null;
        const manager = {
          findOneBy: vi.fn(async (_entity, where) => find(where)),
          findOne: vi.fn(async (_entity, { where }) => find(where)),
          update: vi.fn(async (_entity, { id }, changes) => {
            Object.assign(draft.get(id) ?? {}, changes);
          }),
          insert: vi.fn(async (_entity, values) => {
            draftMovements.push(values);
          }),
        };
        const result = await work(manager);
        products = draft;
        movements.push(...draftMovements);
        return result;
      }),
    };
    const productsRepository = {
      findOneBy: vi.fn(async ({ id }) => products.get(id) ?? null),
    };
    const lastEntriesQuery = {
      distinctOn: () => lastEntriesQuery,
      where: () => lastEntriesQuery,
      andWhere: () => lastEntriesQuery,
      orderBy: () => lastEntriesQuery,
      addOrderBy: () => lastEntriesQuery,
      getMany: async () => [],
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StockService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(Product), useValue: productsRepository },
        {
          provide: getRepositoryToken(StockMovement),
          useValue: { createQueryBuilder: () => lastEntriesQuery },
        },
        {
          provide: SuppliersService,
          useValue: {
            findForLink: vi.fn(async (id: string) => {
              if (id !== SUPPLIER.id) {
                throw new BadRequestException('supplierId inválido.');
              }
              return SUPPLIER;
            }),
            findByIds: vi.fn(
              async (ids: string[]) =>
                new Map(
                  ids.includes(SUPPLIER.id) ? [[SUPPLIER.id, SUPPLIER]] : [],
                ),
            ),
          },
        },
        // Mínimo padrão da loja (#183): 3 unidades.
        {
          provide: StockSettingsService,
          useValue: { getDefaultMinStock: vi.fn(async () => 3) },
        },
      ],
    }).compile();
    service = moduleRef.get(StockService);
  });

  it('lote com dois produtos aumenta o estoque de cada um na quantidade', async () => {
    const items = await service.registerEntryBatch({
      date: '2026-11-18',
      items: [
        { code: '7891033481026', quantity: 3 },
        { code: '#k7p2q', quantity: 5 },
      ],
    });

    expect(items.map((item) => item.currentStock)).toEqual([13, 7]);
    expect(products.get(PILHA_ID)?.stockQuantity).toBe(13);
    expect(products.get(CABO_ID)?.stockQuantity).toBe(7);
    expect(movements).toEqual([
      expect.objectContaining({
        productId: PILHA_ID,
        type: 'purchase',
        quantity: 3,
        previousStock: 10,
        resultingStock: 13,
        unitCost: 300,
        reason: 'Entrada por leitura',
      }),
      expect.objectContaining({
        productId: CABO_ID,
        quantity: 5,
        previousStock: 2,
        resultingStock: 7,
        unitCost: null,
      }),
    ]);
  });

  it('o mesmo produto lido duas vezes vira uma movimentação com a soma', async () => {
    await service.registerEntryBatch({
      date: '2026-11-18',
      items: [
        { code: '7891033481026', quantity: 1 },
        { productId: PILHA_ID, quantity: 2 },
      ],
    });

    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ quantity: 3, resultingStock: 13 });
  });

  it('cada produto leva o seu fornecedor, como na compra avulsa (#306)', async () => {
    await service.registerEntryBatch({
      date: '2026-11-18',
      items: [
        { code: '7891033481026', quantity: 1 },
        { code: 'K7P2Q', quantity: 1 },
      ],
    });

    expect(movements[0]).toMatchObject({
      supplierId: SUPPLIER.id,
      supplierName: 'Distrib. Elétrica',
    });
    expect(movements[1]).toMatchObject({
      supplierId: null,
      supplierName: null,
    });
  });

  it('lote com código inexistente dá 404 com o código e nada é gravado', async () => {
    const attempt = service.registerEntryBatch({
      date: '2026-11-18',
      items: [
        { code: '7891033481026', quantity: 3 },
        { code: '0000000000000', quantity: 1 },
      ],
    });

    await expect(attempt).rejects.toBeInstanceOf(NotFoundException);
    await expect(attempt).rejects.toThrow('0000000000000');
    expect(movements).toEqual([]);
    expect(products.get(PILHA_ID)?.stockQuantity).toBe(10);
  });

  it('supplierId inexistente dá 400 e nada é gravado', async () => {
    await expect(
      service.registerEntryBatch({
        date: '2026-11-18',
        supplierId: '33333333-3333-4333-8333-333333333333',
        items: [{ code: '7891033481026', quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(movements).toEqual([]);
  });

  describe('validação do corpo', () => {
    async function errorsOf(body: object): Promise<string[]> {
      const errors = await validate(
        plainToInstance(CreateStockEntryBatchDto, body),
      );
      return errors.map((error) => error.property);
    }

    it('quantidade zero ou negativa é recusada (400)', async () => {
      expect(
        await errorsOf({
          date: '2026-11-18',
          items: [{ code: '7891033481026', quantity: 0 }],
        }),
      ).toEqual(['items']);
      expect(
        await errorsOf({
          date: '2026-11-18',
          items: [{ code: '7891033481026', quantity: -2 }],
        }),
      ).toEqual(['items']);
    });

    it('lote vazio ou item sem código nem id é recusado (400)', async () => {
      expect(await errorsOf({ date: '2026-11-18', items: [] })).toEqual([
        'items',
      ]);
      expect(
        await errorsOf({ date: '2026-11-18', items: [{ quantity: 1 }] }),
      ).toEqual(['items']);
    });

    it('lote válido passa', async () => {
      expect(
        await errorsOf({
          date: '2026-11-18',
          items: [{ code: '7891033481026', quantity: 2 }],
        }),
      ).toEqual([]);
    });
  });
});
