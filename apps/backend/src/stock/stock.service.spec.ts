import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Between, DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import { SuppliersService } from '../suppliers/suppliers.service.js';
import type { CreateStockMovementDto } from './dto/create-stock-movement.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockSettingsService } from './stock-settings.service.js';
import { StockService } from './stock.service.js';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const SUPPLIER = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Distrib. Elétrica',
  phone: null,
};
const MISSING_SUPPLIER_ID = '33333333-3333-4333-8333-333333333333';

type StoredProduct = {
  id: string;
  stockQuantity: number;
  costPrice: number;
  minStock: number | null;
  idealStock: number;
  location: string | null;
  sublocation: string | null;
  supplierId: string | null;
};

describe('StockService', () => {
  let service: StockService;
  // Banco em memória: o mock do EntityManager lê e escreve aqui.
  let product: StoredProduct;
  let movements: Array<Record<string, unknown>>;
  let movementsRepository: { find: ReturnType<typeof vi.fn> };
  let productsRepository: {
    findOneBy: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let criticalQuery: {
    where: ReturnType<typeof vi.fn>;
    getCount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    product = {
      id: PRODUCT_ID,
      stockQuantity: 10,
      costPrice: 500,
      minStock: 5,
      idealStock: 20,
      location: null,
      sublocation: null,
      supplierId: null,
    };
    movements = [];

    const manager = {
      findOne: vi.fn(async (_entity, { where }) =>
        where.id === product.id ? { ...product } : null,
      ),
      update: vi.fn(async (_entity, _where, changes) => {
        Object.assign(product, changes);
      }),
      insert: vi.fn(async (_entity, values) => {
        movements.push(values);
      }),
    };
    const dataSource = {
      transaction: vi.fn(async (work) => work(manager)),
    };
    criticalQuery = {
      where: vi.fn(() => criticalQuery),
      getCount: vi.fn(async () => 2),
    };
    productsRepository = {
      findOneBy: vi.fn(async ({ id }) =>
        id === product.id ? { ...product } : null,
      ),
      update: vi.fn(async ({ id }, changes) => {
        if (id !== product.id) return { affected: 0 };
        Object.assign(product, changes);
        return { affected: 1 };
      }),
      createQueryBuilder: vi.fn(() => criticalQuery),
    };
    // Sem compras anteriores: a "última entrada" não importa aqui.
    const lastEntriesQuery = {
      distinctOn: () => lastEntriesQuery,
      where: () => lastEntriesQuery,
      andWhere: () => lastEntriesQuery,
      orderBy: () => lastEntriesQuery,
      addOrderBy: () => lastEntriesQuery,
      select: () => lastEntriesQuery,
      addSelect: () => lastEntriesQuery,
      getMany: async () => [],
      getRawOne: async () => ({ units: '0', invoiceNumbers: null }),
    };
    movementsRepository = {
      find: vi.fn(async () => []),
      findOne: vi.fn(async () => null),
      createQueryBuilder: vi.fn(() => lastEntriesQuery),
    } as typeof movementsRepository;
    // Mínimo padrão da loja: 3 unidades.
    const settingsService = { getDefaultMinStock: vi.fn(async () => 3) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StockService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(Product), useValue: productsRepository },
        {
          provide: getRepositoryToken(StockMovement),
          useValue: movementsRepository,
        },
        {
          provide: SuppliersService,
          // Um fornecedor só, o SUPPLIER; outro id é recusado como no real.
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
        { provide: StockSettingsService, useValue: settingsService },
      ],
    }).compile();
    service = moduleRef.get(StockService);
  });

  function movement(
    overrides: Partial<CreateStockMovementDto>,
  ): CreateStockMovementDto {
    return {
      productId: PRODUCT_ID,
      type: 'purchase',
      quantity: 5,
      date: '2026-10-21',
      ...overrides,
    };
  }

  describe('registerMovement', () => {
    it('compra soma ao estoque e guarda o saldo antes e depois', async () => {
      const item = await service.registerMovement(
        movement({ type: 'purchase', quantity: 5, invoiceNumber: '4412' }),
      );

      expect(item.currentStock).toBe(15);
      expect(movements).toEqual([
        expect.objectContaining({
          type: 'purchase',
          quantity: 5,
          previousStock: 10,
          resultingStock: 15,
          invoiceNumber: '4412',
        }),
      ]);
    });

    it('compra com custo unitário passa o custo para o produto', async () => {
      await service.registerMovement(
        movement({ type: 'purchase', unitCost: 750 }),
      );

      expect(product.costPrice).toBe(750);
    });

    it('compra sem custo unitário mantém o custo do produto', async () => {
      await service.registerMovement(movement({ type: 'purchase' }));

      expect(product.costPrice).toBe(500);
    });

    it('devolução soma ao estoque mas não mexe no custo', async () => {
      const item = await service.registerMovement(
        movement({ type: 'return', quantity: 2, unitCost: 900 }),
      );

      expect(item.currentStock).toBe(12);
      expect(product.costPrice).toBe(500);
    });

    it('ajuste tira do estoque', async () => {
      const item = await service.registerMovement(
        movement({ type: 'adjustment', quantity: 4, reason: 'Quebra' }),
      );

      expect(item.currentStock).toBe(6);
    });

    it('rejeita ajuste maior que o estoque (400), sem gravar nada', async () => {
      await expect(
        service.registerMovement(
          movement({ type: 'adjustment', quantity: 11 }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(product.stockQuantity).toBe(10);
      expect(movements).toEqual([]);
    });

    it('inventário substitui o estoque pela contagem, inclusive zero', async () => {
      const item = await service.registerMovement(
        movement({ type: 'inventory', quantity: 0 }),
      );

      expect(item.currentStock).toBe(0);
      expect(movements[0]).toMatchObject({
        previousStock: 10,
        resultingStock: 0,
      });
    });

    it('rejeita quantidade zero fora do inventário (400)', async () => {
      await expect(
        service.registerMovement(movement({ type: 'purchase', quantity: 0 })),
      ).rejects.toThrow('a partir de 1');
      expect(movements).toEqual([]);
    });

    it('quebra de 2 com 5 un. leva a 3 e guarda o custo do produto (#180)', async () => {
      product.stockQuantity = 5;
      product.costPrice = 820;
      const item = await service.registerMovement(
        movement({ type: 'breakage', quantity: 2 }),
      );

      expect(item.currentStock).toBe(3);
      expect(movements[0]).toMatchObject({
        type: 'breakage',
        previousStock: 5,
        resultingStock: 3,
        unitCost: 820,
      });
    });

    it('ajuste com direction "in" soma ao estoque', async () => {
      const item = await service.registerMovement(
        movement({ type: 'adjustment', direction: 'in', quantity: 3 }),
      );

      expect(item.currentStock).toBe(13);
    });

    it('devolução ao fornecedor tira, e não passa do estoque (400)', async () => {
      const item = await service.registerMovement(
        movement({ type: 'supplier_return', quantity: 4 }),
      );
      expect(item.currentStock).toBe(6);

      await expect(
        service.registerMovement(
          movement({ type: 'supplier_return', quantity: 7 }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa direction fora do ajuste (400)', async () => {
      await expect(
        service.registerMovement(
          movement({ type: 'breakage', direction: 'in', quantity: 1 }),
        ),
      ).rejects.toThrow('direction só vale no ajuste');
      expect(movements).toEqual([]);
    });

    it('produto inexistente dá 404', async () => {
      await expect(
        service.registerMovement(
          movement({ productId: '99999999-9999-4999-8999-999999999999' }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('fornecedor da entrada (#306)', () => {
    it('compra sem fornecedor digitado usa o fornecedor do produto', async () => {
      product.supplierId = SUPPLIER.id;

      await service.registerMovement(movement({ type: 'purchase' }));

      expect(movements[0]).toMatchObject({
        supplierId: SUPPLIER.id,
        supplierName: 'Distrib. Elétrica',
      });
    });

    it('texto livre continua aceito e vale no lugar do fornecedor do produto', async () => {
      product.supplierId = SUPPLIER.id;

      await service.registerMovement(
        movement({ type: 'purchase', supplierName: 'Feira da Vila' }),
      );

      expect(movements[0]).toMatchObject({
        supplierId: null,
        supplierName: 'Feira da Vila',
      });
    });

    it('supplierId informado guarda o fornecedor e o nome dele', async () => {
      await service.registerMovement(
        movement({ type: 'purchase', supplierId: SUPPLIER.id }),
      );

      expect(movements[0]).toMatchObject({
        supplierId: SUPPLIER.id,
        supplierName: 'Distrib. Elétrica',
      });
    });

    it('produto sem fornecedor e sem texto: a compra fica sem fornecedor', async () => {
      await service.registerMovement(movement({ type: 'purchase' }));

      expect(movements[0]).toMatchObject({
        supplierId: null,
        supplierName: null,
      });
    });

    it('supplierId inexistente dá 400 e não mexe no estoque', async () => {
      await expect(
        service.registerMovement(
          movement({ type: 'purchase', supplierId: MISSING_SUPPLIER_ID }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(movements).toEqual([]);
      expect(product.stockQuantity).toBe(10);
    });

    it('supplierId numa quebra dá 400', async () => {
      await expect(
        service.registerMovement(
          movement({ type: 'breakage', quantity: 1, supplierId: SUPPLIER.id }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(movements).toEqual([]);
    });

    it('a quebra não herda o fornecedor do produto', async () => {
      product.supplierId = SUPPLIER.id;

      await service.registerMovement(
        movement({ type: 'breakage', quantity: 1 }),
      );

      expect(movements[0]).toMatchObject({ supplierId: null });
    });
  });

  describe('findMovements', () => {
    it('lista da mais nova para a mais antiga, sem filtro por padrão', async () => {
      await service.findMovements();

      expect(movementsRepository.find).toHaveBeenCalledWith({
        where: {},
        order: { createdAt: 'DESC' },
      });
    });

    it('filtra por produto e limita a quantidade', async () => {
      await service.findMovements({ productId: PRODUCT_ID, limit: 50 });

      expect(movementsRepository.find).toHaveBeenCalledWith({
        where: { productId: PRODUCT_ID },
        order: { createdAt: 'DESC' },
        take: 50,
      });
    });

    it('filtra por tipo e período (dias com as duas pontas)', async () => {
      await service.findMovements({
        type: 'breakage',
        from: '2026-10-01',
        to: '2026-10-31',
      });

      expect(movementsRepository.find).toHaveBeenCalledWith({
        where: { type: 'breakage', date: Between('2026-10-01', '2026-10-31') },
        order: { createdAt: 'DESC' },
      });
    });

    it('recusa from depois de to (400)', async () => {
      await expect(
        service.findMovements({ from: '2026-11-02', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('mínimo do produto e da loja', () => {
    it('o produto com mínimo próprio usa o dele', async () => {
      const item = await service.findOne(PRODUCT_ID);

      expect(item).toMatchObject({ minStock: 5, productMinStock: 5 });
    });

    it('o produto sem mínimo próprio usa o padrão da loja', async () => {
      product.minStock = null;

      const item = await service.findOne(PRODUCT_ID);

      expect(item).toMatchObject({ minStock: 3, productMinStock: null });
    });

    it('o mínimo null volta o produto ao padrão da loja', async () => {
      const item = await service.updateStock(PRODUCT_ID, { minStock: null });

      expect(productsRepository.update).toHaveBeenCalledWith(
        { id: PRODUCT_ID },
        { minStock: null },
      );
      expect(item).toMatchObject({ minStock: 3, productMinStock: null });
    });

    it('conta como crítico o saldo no mínimo ou abaixo, com o da loja quando o produto não tem', async () => {
      const summary = await service.getSummary();

      expect(summary.critical).toBe(2);
      expect(criticalQuery.where).toHaveBeenCalledWith(
        'p.stockQuantity <= COALESCE(p.minStock, :defaultMinStock)',
        { defaultMinStock: 3 },
      );
    });
  });

  describe('getBalanceImpact', () => {
    it('recusa from depois de to (400)', async () => {
      await expect(
        service.getBalanceImpact({ from: '2026-11-02', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
