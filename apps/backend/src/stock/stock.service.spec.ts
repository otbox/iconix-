import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Between, DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import type { CreateStockMovementDto } from './dto/create-stock-movement.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockService } from './stock.service.js';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';

type StoredProduct = {
  id: string;
  stockQuantity: number;
  costPrice: number;
  minStock: number;
  idealStock: number;
  location: string | null;
  sublocation: string | null;
};

describe('StockService', () => {
  let service: StockService;
  // Banco em memória: o mock do EntityManager lê e escreve aqui.
  let product: StoredProduct;
  let movements: Array<Record<string, unknown>>;
  let movementsRepository: { find: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    product = {
      id: PRODUCT_ID,
      stockQuantity: 10,
      costPrice: 500,
      minStock: 5,
      idealStock: 20,
      location: null,
      sublocation: null,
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
    const productsRepository = {
      findOneBy: vi.fn(async ({ id }) =>
        id === product.id ? { ...product } : null,
      ),
    };
    // Sem compras anteriores: a "última entrada" não importa aqui.
    const lastEntriesQuery = {
      distinctOn: () => lastEntriesQuery,
      where: () => lastEntriesQuery,
      andWhere: () => lastEntriesQuery,
      orderBy: () => lastEntriesQuery,
      addOrderBy: () => lastEntriesQuery,
      getMany: async () => [],
    };
    movementsRepository = {
      find: vi.fn(async () => []),
      createQueryBuilder: vi.fn(() => lastEntriesQuery),
    } as typeof movementsRepository;

    const moduleRef = await Test.createTestingModule({
      providers: [
        StockService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(Product), useValue: productsRepository },
        {
          provide: getRepositoryToken(StockMovement),
          useValue: movementsRepository,
        },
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

  describe('getBalanceImpact', () => {
    it('recusa from depois de to (400)', async () => {
      await expect(
        service.getBalanceImpact({ from: '2026-11-02', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
