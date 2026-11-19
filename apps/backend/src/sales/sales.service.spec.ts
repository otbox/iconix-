import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, type FindOperator } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { SaleItem } from './entities/sale-item.entity.js';
import { Sale } from './entities/sale.entity.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { SalesService } from './sales.service.js';

const COFFEE_ID = '11111111-1111-4111-8111-111111111111';
const SUGAR_ID = '22222222-2222-4222-8222-222222222222';
const SALE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OPERATOR_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SPEAKER_ID = '33333333-3333-4333-8333-333333333333';

type StoredProduct = {
  id: string;
  name: string;
  stockQuantity: number;
  basePrice: number;
  pixDiscountPercent: number;
};
type FindOptions = {
  where: { id: FindOperator<string[]>; stockQuantity?: unknown };
};

describe('SalesService', () => {
  let service: SalesService;
  // Banco em memória: o mock do EntityManager lê e escreve nestes mapas.
  let products: Map<string, StoredProduct>;
  let sales: Map<string, Sale>;
  let movements: Array<Record<string, unknown>>;
  let operators: Map<string, { id: string; name: string }>;
  let manager: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    decrement: ReturnType<typeof vi.fn>;
  };
  let dataSource: {
    transaction: ReturnType<typeof vi.fn>;
    manager: typeof manager;
  };
  let salesRepository: { findOne: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    products = new Map([
      [
        COFFEE_ID,
        {
          id: COFFEE_ID,
          name: 'Café 500g',
          stockQuantity: 10,
          basePrice: 1500,
          pixDiscountPercent: 0,
        },
      ],
      [
        SUGAR_ID,
        {
          id: SUGAR_ID,
          name: 'Açúcar 1kg',
          stockQuantity: 0,
          basePrice: 600,
          pixDiscountPercent: 0,
        },
      ],
      // R$ 110,00 no cartão e R$ 100,00 no Pix/dinheiro.
      [
        SPEAKER_ID,
        {
          id: SPEAKER_ID,
          name: 'Caixinha de Som BT',
          stockQuantity: 5,
          basePrice: 11000,
          pixDiscountPercent: 9.09,
        },
      ],
    ]);
    sales = new Map();
    movements = [];
    operators = new Map([
      [OPERATOR_ID, { id: OPERATOR_ID, name: 'Esposa do Sergio' }],
    ]);

    manager = {
      findOne: vi.fn(async (_entity, { where }: { where: { id: string } }) => {
        const operator = operators.get(where.id);
        return operator ? { ...operator } : null;
      }),
      find: vi.fn(async (_entity, { where }: FindOptions) => {
        const ids = where.id.value;
        const found = [...products.values()]
          .filter((product) => ids.includes(product.id))
          .map((product) => ({ ...product }));
        // A segunda busca (avisos) filtra stockQuantity < 0.
        return where.stockQuantity
          ? found.filter((product) => product.stockQuantity < 0)
          : found;
      }),
      insert: vi.fn(async (entity, values) => {
        if (entity === Sale) {
          sales.set(values.id, { ...values, items: [] });
        } else if (entity === SaleItem) {
          for (const item of values) sales.get(item.saleId)?.items.push(item);
        } else if (entity === StockMovement) {
          movements.push(...values);
        }
      }),
      decrement: vi.fn(async (_entity, { id }, _property, quantity) => {
        const product = products.get(id);
        if (product) product.stockQuantity -= quantity;
      }),
    };
    dataSource = {
      transaction: vi.fn(async (work) => work(manager)),
      manager,
    };
    salesRepository = {
      findOne: vi.fn(async ({ where }) => sales.get(where.id) ?? null),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SalesService,
        { provide: getRepositoryToken(Sale), useValue: salesRepository },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(SalesService);
  });

  function buildSale(overrides: Partial<CreateSaleDto> = {}): CreateSaleDto {
    return {
      id: SALE_ID,
      items: [{ productId: COFFEE_ID, quantity: 2, unitPrice: 1500 }],
      paymentMethod: 'cash',
      receivedAmount: 5000,
      ...overrides,
    };
  }

  describe('register', () => {
    it('grava a venda com os itens e desconta o estoque de cada produto', async () => {
      const dto = buildSale({
        items: [
          { productId: COFFEE_ID, quantity: 2, unitPrice: 1500 },
          { productId: COFFEE_ID, quantity: 1, unitPrice: 1500 },
        ],
        discount: 500,
        soldAt: '2026-10-05T14:30:00.000Z',
      });

      const { sale, created } = await service.register(dto);

      expect(created).toBe(true);
      expect(products.get(COFFEE_ID)?.stockQuantity).toBe(7);
      expect(sale).toMatchObject({
        id: SALE_ID,
        subtotal: 4500,
        discount: 500,
        total: 4000,
        paymentMethod: 'cash',
        receivedAmount: 5000,
        soldAt: new Date('2026-10-05T14:30:00.000Z'),
        stockWarnings: [],
      });
      expect(sale.items).toEqual([
        {
          productId: COFFEE_ID,
          name: 'Café 500g',
          quantity: 2,
          unitPrice: 1500,
          total: 3000,
        },
        {
          productId: COFFEE_ID,
          name: 'Café 500g',
          quantity: 1,
          unitPrice: 1500,
          total: 1500,
        },
      ]);
      expect(sales.get(SALE_ID)?.items).toHaveLength(2);
      expect(dataSource.transaction).toHaveBeenCalledOnce();
    });

    it('conclui a venda sem saldo, deixa o estoque negativo e avisa', async () => {
      const first = await service.register(
        buildSale({
          items: [{ productId: SUGAR_ID, quantity: 1, unitPrice: 600 }],
        }),
      );

      expect(products.get(SUGAR_ID)?.stockQuantity).toBe(-1);
      expect(first.sale.stockWarnings).toEqual([
        { productId: SUGAR_ID, name: 'Açúcar 1kg', stockQuantity: -1 },
      ]);

      const second = await service.register(
        buildSale({
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          items: [{ productId: SUGAR_ID, quantity: 1, unitPrice: 600 }],
        }),
      );

      expect(second.created).toBe(true);
      expect(products.get(SUGAR_ID)?.stockQuantity).toBe(-2);
      expect(second.sale.stockWarnings).toEqual([
        { productId: SUGAR_ID, name: 'Açúcar 1kg', stockQuantity: -2 },
      ]);
    });

    it('grava a baixa no histórico do estoque, com o saldo antes e depois', async () => {
      await service.register(
        buildSale({
          items: [
            { productId: COFFEE_ID, quantity: 2, unitPrice: 1500 },
            { productId: COFFEE_ID, quantity: 1, unitPrice: 1500 },
            { productId: SUGAR_ID, quantity: 1, unitPrice: 600 },
          ],
        }),
      );

      expect(movements).toEqual([
        expect.objectContaining({
          productId: COFFEE_ID,
          type: 'sale',
          quantity: 3,
          previousStock: 10,
          resultingStock: 7,
          reason: `Venda ${SALE_ID}`,
        }),
        expect.objectContaining({
          productId: SUGAR_ID,
          type: 'sale',
          quantity: 1,
          previousStock: 0,
          resultingStock: -1,
        }),
      ]);
    });

    it('não grava a baixa de novo quando o mesmo id é reenviado', async () => {
      const dto = buildSale();
      await service.register(dto);
      await service.register(dto);

      expect(movements).toHaveLength(1);
    });

    it('devolve a venda já gravada quando o mesmo id é reenviado, sem descontar de novo', async () => {
      const dto = buildSale();
      const first = await service.register(dto);

      const retry = await service.register(dto);

      expect(retry.created).toBe(false);
      expect(retry.sale).toEqual(first.sale);
      expect(products.get(COFFEE_ID)?.stockQuantity).toBe(8);
      expect(manager.decrement).toHaveBeenCalledOnce();
      expect(dataSource.transaction).toHaveBeenCalledOnce();
    });

    it('devolve a venda gravada pelo outro envio quando dois chegam juntos', async () => {
      const dto = buildSale();
      // O outro envio grava a venda depois da checagem inicial deste, que
      // então esbarra na chave primária ao gravar.
      await service.register(dto);
      salesRepository.findOne.mockResolvedValueOnce(null);
      dataSource.transaction.mockRejectedValueOnce(
        new QueryFailedError(
          'INSERT INTO "sales"',
          [],
          Object.assign(new Error('duplicate key'), { code: '23505' }),
        ),
      );

      const result = await service.register(dto);

      expect(result.created).toBe(false);
      expect(result.sale.id).toBe(SALE_ID);
      expect(products.get(COFFEE_ID)?.stockQuantity).toBe(8);
    });

    it('rejeita produto inexistente com 404 citando o id, sem gravar nada', async () => {
      const missingId = '99999999-9999-4999-8999-999999999999';

      const attempt = service.register(
        buildSale({
          items: [
            { productId: COFFEE_ID, quantity: 1, unitPrice: 1500 },
            { productId: missingId, quantity: 1, unitPrice: 100 },
          ],
        }),
      );

      await expect(attempt).rejects.toBeInstanceOf(NotFoundException);
      await expect(attempt).rejects.toThrow(missingId);
      expect(manager.insert).not.toHaveBeenCalled();
      expect(manager.decrement).not.toHaveBeenCalled();
    });

    it('rejeita desconto maior que o subtotal com 400, sem abrir transação', async () => {
      await expect(
        service.register(buildSale({ discount: 3001 })),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('rejeita com 400 o subtotal que não cabe na coluna int do banco', async () => {
      const dto = buildSale({
        items: [
          { productId: COFFEE_ID, quantity: 1, unitPrice: 2_000_000_000 },
          { productId: SUGAR_ID, quantity: 1, unitPrice: 2_000_000_000 },
        ],
      });

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('Pix e cartão (#234)', () => {
    function speakerSale(
      paymentMethod: CreateSaleDto['paymentMethod'],
      unitPrice: number,
      receivedAmount?: number,
    ) {
      return buildSale({
        items: [{ productId: SPEAKER_ID, quantity: 1, unitPrice }],
        paymentMethod,
        receivedAmount,
      });
    }

    it('grava a venda no Pix pelo preço Pix, sem valor recebido', async () => {
      const { sale } = await service.register(speakerSale('pix', 10000, 10000));

      expect(sale).toMatchObject({
        paymentMethod: 'pix',
        total: 10000,
        receivedAmount: null,
        priceMismatch: false,
      });
    });

    it('grava a venda no cartão pelo preço base', async () => {
      const { sale } = await service.register(speakerSale('card', 11000));

      expect(sale).toMatchObject({
        paymentMethod: 'card',
        total: 11000,
        receivedAmount: null,
        priceMismatch: false,
      });
      expect(products.get(SPEAKER_ID)?.stockQuantity).toBe(4);
    });

    it('aceita o cartão cobrado pelo preço Pix e marca a diferença de preço', async () => {
      const { sale, created } = await service.register(
        speakerSale('card', 10000),
      );

      expect(created).toBe(true);
      expect(sale).toMatchObject({ total: 10000, priceMismatch: true });
      expect(products.get(SPEAKER_ID)?.stockQuantity).toBe(4);
    });

    it('aceita a venda antiga em dinheiro, com recebido e sem diferença de preço', async () => {
      const { sale } = await service.register(
        speakerSale('cash', 10000, 15000),
      );

      expect(sale).toMatchObject({
        paymentMethod: 'cash',
        receivedAmount: 15000,
        priceMismatch: false,
      });
    });

    it('marca a venda em dinheiro cobrada pelo preço do cartão', async () => {
      const { sale } = await service.register(speakerSale('cash', 11000));

      expect(sale.priceMismatch).toBe(true);
    });
  });

  describe('operador (#169)', () => {
    it('grava o operador com o nome dele e a data da venda', async () => {
      const { sale } = await service.register(
        buildSale({
          operatorId: OPERATOR_ID,
          soldAt: '2026-11-18T13:00:00.000Z',
        }),
      );

      expect(sale).toMatchObject({
        operatorId: OPERATOR_ID,
        operatorName: 'Esposa do Sergio',
        soldAt: new Date('2026-11-18T13:00:00.000Z'),
      });
      await expect(service.findOne(SALE_ID)).resolves.toMatchObject({
        operatorId: OPERATOR_ID,
        operatorName: 'Esposa do Sergio',
      });
    });

    it('aceita a venda antiga, sem operador', async () => {
      const { sale, created } = await service.register(buildSale());

      expect(created).toBe(true);
      expect(sale).toMatchObject({ operatorId: null, operatorName: null });
      expect(manager.findOne).not.toHaveBeenCalled();
    });

    it('recusa operador inexistente com 400, sem gravar nem baixar estoque', async () => {
      const missingId = '99999999-9999-4999-8999-999999999999';

      const attempt = service.register(buildSale({ operatorId: missingId }));

      await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
      await expect(attempt).rejects.toThrow(missingId);
      expect(manager.insert).not.toHaveBeenCalled();
      expect(manager.decrement).not.toHaveBeenCalled();
      expect(products.get(COFFEE_ID)?.stockQuantity).toBe(10);
    });

    it('a venda antiga mantém o nome da época quando o operador é renomeado', async () => {
      await service.register(buildSale({ operatorId: OPERATOR_ID }));
      operators.set(OPERATOR_ID, { id: OPERATOR_ID, name: 'Maria' });

      await expect(service.findOne(SALE_ID)).resolves.toMatchObject({
        operatorName: 'Esposa do Sergio',
      });
    });
  });

  describe('findOne', () => {
    it('devolve a venda gravada', async () => {
      await service.register(buildSale());

      const sale = await service.findOne(SALE_ID);

      expect(sale).toMatchObject({ id: SALE_ID, total: 3000 });
      expect(sale).not.toHaveProperty('stockWarnings');
    });

    it('rejeita venda inexistente com 404', async () => {
      await expect(service.findOne(SALE_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
