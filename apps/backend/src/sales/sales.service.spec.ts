import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, type FindOperator } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  promotionType?: 'percent' | 'fixed' | null;
  promotionValue?: number | null;
  promotionStartsOn?: string | null;
  promotionEndsOn?: string | null;
};
type FindOptions = {
  where: { id: FindOperator<string[]>; stockQuantity?: unknown };
};

// Query builder falso das leituras do histórico: guarda cada chamada (para
// o teste conferir filtros, ordem e página) e devolve o que o teste mandar.
type FakeQueryBuilder = Record<string, ReturnType<typeof vi.fn>> & {
  calls: Array<[string, ...unknown[]]>;
  result: { many: [unknown[], number]; raw: unknown[] };
};

const CHAINED = [
  'select',
  'addSelect',
  'innerJoin',
  'where',
  'andWhere',
  'orderBy',
  'addOrderBy',
  'groupBy',
  'skip',
  'take',
  'limit',
];

function fakeQueryBuilder(): FakeQueryBuilder {
  const builder = {
    calls: [],
    result: { many: [[], 0], raw: [] },
  } as unknown as FakeQueryBuilder;
  for (const method of CHAINED) {
    builder[method] = vi.fn((...args: unknown[]) => {
      builder.calls.push([method, ...args]);
      return builder;
    });
  }
  builder.getManyAndCount = vi.fn(async () => builder.result.many);
  builder.getRawMany = vi.fn(async () => builder.result.raw);
  return builder;
}

/** Os parâmetros de todos os where/andWhere, juntos. */
function whereParams(builder: FakeQueryBuilder): Record<string, unknown> {
  return Object.assign(
    {},
    ...builder.calls
      .filter(([method]) => method === 'where' || method === 'andWhere')
      .map(([, , params]) => params ?? {}),
  );
}

function storedSale(id: string, soldAt: string): Sale {
  return Object.assign(new Sale(), {
    id,
    subtotal: 13990,
    discount: 1000,
    total: 12990,
    receivedAmount: 15000,
    paymentMethod: 'cash',
    soldAt: new Date(soldAt),
    createdAt: new Date(soldAt),
  });
}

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
  let salesRepository: {
    findOne: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let saleItemsRepository: { createQueryBuilder: ReturnType<typeof vi.fn> };
  let salesBuilder: FakeQueryBuilder;
  let itemsBuilder: FakeQueryBuilder;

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
    salesBuilder = fakeQueryBuilder();
    // Cada método faz uma consulta só de itens: as unidades de cada venda
    // da lista ou o ranking dos mais vendidos.
    itemsBuilder = fakeQueryBuilder();
    salesRepository = {
      findOne: vi.fn(async ({ where }) => sales.get(where.id) ?? null),
      createQueryBuilder: vi.fn(() => salesBuilder),
    };
    saleItemsRepository = {
      createQueryBuilder: vi.fn(() => itemsBuilder),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SalesService,
        { provide: getRepositoryToken(Sale), useValue: salesRepository },
        {
          provide: getRepositoryToken(SaleItem),
          useValue: saleItemsRepository,
        },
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

    describe('com promoção (#243)', () => {
      beforeEach(() => {
        // 10% de 1 a 10/11: R$ 99,00 no cartão.
        Object.assign(products.get(SPEAKER_ID) as StoredProduct, {
          promotionType: 'percent',
          promotionValue: 10,
          promotionStartsOn: '2026-11-01',
          promotionEndsOn: '2026-11-10',
        });
      });

      it('confere pelo preço promocional da hora da venda', async () => {
        const { sale } = await service.register(
          buildSale({
            items: [{ productId: SPEAKER_ID, quantity: 1, unitPrice: 9900 }],
            paymentMethod: 'card',
            soldAt: '2026-11-05T15:00:00.000Z',
          }),
        );

        expect(sale).toMatchObject({ total: 9900, priceMismatch: false });
      });

      it('aceita e marca o preço promocional cobrado depois do fim da promoção', async () => {
        const { sale, created } = await service.register(
          buildSale({
            items: [{ productId: SPEAKER_ID, quantity: 1, unitPrice: 9900 }],
            paymentMethod: 'card',
            soldAt: '2026-11-12T15:00:00.000Z',
          }),
        );

        expect(created).toBe(true);
        expect(sale).toMatchObject({ total: 9900, priceMismatch: true });
      });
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

  describe('findAll', () => {
    const OTHER_SALE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    afterEach(() => {
      vi.useRealTimers();
    });

    it('sem datas, lista as vendas de hoje da loja, da mais recente, com as unidades de cada uma', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-17T15:00:00Z'));
      salesBuilder.result.many = [
        [
          storedSale(SALE_ID, '2026-11-17T19:42:00Z'),
          storedSale(OTHER_SALE_ID, '2026-11-17T19:15:00Z'),
        ],
        2,
      ];
      itemsBuilder.result.raw = [
        { saleId: SALE_ID, units: '3' },
        { saleId: OTHER_SALE_ID, units: '1' },
      ];

      const list = await service.findAll({});

      expect(list).toEqual({
        items: [
          {
            id: SALE_ID,
            soldAt: new Date('2026-11-17T19:42:00Z'),
            subtotal: 13990,
            discount: 1000,
            total: 12990,
            paymentMethod: 'cash',
            itemsCount: 3,
          },
          expect.objectContaining({ id: OTHER_SALE_ID, itemsCount: 1 }),
        ],
        totalCount: 2,
        page: 1,
        limit: 20,
      });
      expect(whereParams(salesBuilder)).toEqual({
        start: new Date('2026-11-17T03:00:00Z'),
        end: new Date('2026-11-18T03:00:00Z'),
      });
      expect(salesBuilder.orderBy).toHaveBeenCalledWith('sale.soldAt', 'DESC');
      expect(salesBuilder.skip).toHaveBeenCalledWith(0);
      expect(salesBuilder.take).toHaveBeenCalledWith(20);
      expect(whereParams(itemsBuilder)).toEqual({
        saleIds: [SALE_ID, OTHER_SALE_ID],
      });
    });

    it('filtra pelo período inclusivo, forma de pagamento e produto, na página pedida', async () => {
      await service.findAll({
        from: '2026-11-01',
        to: '2026-11-02',
        paymentMethod: 'cash',
        productId: COFFEE_ID,
        page: 3,
        limit: 10,
      });

      expect(whereParams(salesBuilder)).toEqual({
        start: new Date('2026-11-01T03:00:00Z'),
        end: new Date('2026-11-03T03:00:00Z'),
        paymentMethod: 'cash',
        productId: COFFEE_ID,
      });
      expect(salesBuilder.skip).toHaveBeenCalledWith(20);
      expect(salesBuilder.take).toHaveBeenCalledWith(10);
    });

    it('período sem vendas devolve a lista vazia, sem consultar os itens', async () => {
      const list = await service.findAll({ from: '2026-01-01' });

      expect(list).toEqual({ items: [], totalCount: 0, page: 1, limit: 20 });
      expect(saleItemsRepository.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('rejeita from depois de to com 400, sem consultar o banco', async () => {
      await expect(
        service.findAll({ from: '2026-11-10', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(salesBuilder.getManyAndCount).not.toHaveBeenCalled();
    });
  });

  describe('findTopProducts', () => {
    it('devolve o ranking do período em números, com 5 produtos por padrão', async () => {
      itemsBuilder.result.raw = [
        {
          productId: COFFEE_ID,
          name: 'Café 500g',
          unitsSold: '14',
          revenue: '21000',
        },
        {
          productId: SUGAR_ID,
          name: 'Açúcar 1kg',
          unitsSold: '9',
          revenue: '4500',
        },
      ];

      const top = await service.findTopProducts({
        from: '2026-11-01',
        to: '2026-11-17',
      });

      expect(top).toEqual([
        { productId: COFFEE_ID, name: 'Café 500g', quantity: 14, total: 21000 },
        { productId: SUGAR_ID, name: 'Açúcar 1kg', quantity: 9, total: 4500 },
      ]);
      expect(whereParams(itemsBuilder)).toEqual({
        start: new Date('2026-11-01T03:00:00Z'),
        end: new Date('2026-11-18T03:00:00Z'),
      });
      expect(itemsBuilder.orderBy).toHaveBeenCalledWith('"unitsSold"', 'DESC');
      expect(itemsBuilder.limit).toHaveBeenCalledWith(5);
    });

    it('respeita o limit e a forma de pagamento pedidos', async () => {
      await service.findTopProducts({ limit: 10, paymentMethod: 'cash' });

      expect(itemsBuilder.limit).toHaveBeenCalledWith(10);
      expect(whereParams(itemsBuilder)).toMatchObject({
        paymentMethod: 'cash',
      });
    });

    it('período sem vendas devolve lista vazia', async () => {
      await expect(
        service.findTopProducts({ from: '2020-01-01' }),
      ).resolves.toEqual([]);
    });

    it('rejeita from depois de to com 400', async () => {
      await expect(
        service.findTopProducts({ from: '2026-11-10', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
  describe('getSummary', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('sem datas, resume as vendas de hoje da loja: contagem, totais e ticket médio', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-17T15:00:00Z'));
      // Três vendas hoje (R$ 100, R$ 50 e R$ 150 com R$ 10 de desconto).
      salesBuilder.result.raw = [
        {
          paymentMethod: 'cash',
          salesCount: '3',
          grossTotal: '30000',
          discountTotal: '1000',
          netTotal: '29000',
          lastSoldAt: new Date('2026-11-17T19:42:00Z'),
        },
      ];
      itemsBuilder.result.raw = [
        {
          productId: COFFEE_ID,
          name: 'Café 500g',
          unitsSold: '4',
          revenue: '6000',
        },
      ];

      const summary = await service.getSummary({});

      expect(summary).toEqual({
        from: '2026-11-17',
        to: '2026-11-17',
        salesCount: 3,
        grossTotal: 30000,
        discountTotal: 1000,
        netTotal: 29000,
        // 29000 / 3 = 9666,67, arredondado para o centavo.
        averageTicket: 9667,
        byPaymentMethod: [
          { paymentMethod: 'cash', salesCount: 3, total: 29000 },
        ],
        topProducts: [
          { productId: COFFEE_ID, name: 'Café 500g', quantity: 4, total: 6000 },
        ],
        lastSoldAt: new Date('2026-11-17T19:42:00Z'),
      });
      const todayWindow = {
        start: new Date('2026-11-17T03:00:00Z'),
        end: new Date('2026-11-18T03:00:00Z'),
      };
      expect(whereParams(salesBuilder)).toEqual(todayWindow);
      expect(salesBuilder.groupBy).toHaveBeenCalledWith('sale.paymentMethod');
      // Os mais vendidos respondem ao mesmo período, com o top 5 padrão.
      expect(whereParams(itemsBuilder)).toEqual(todayWindow);
      expect(itemsBuilder.limit).toHaveBeenCalledWith(5);
    });

    it('soma as formas de pagamento, da de maior total, e pega a última venda entre elas', async () => {
      salesBuilder.result.raw = [
        {
          paymentMethod: 'cash',
          salesCount: 1,
          grossTotal: 5000,
          discountTotal: 0,
          netTotal: 5000,
          lastSoldAt: '2026-11-10T13:00:00.000Z',
        },
        {
          // Forma que o caixa ainda não tem: o resumo só repassa o que achar.
          paymentMethod: 'pix',
          salesCount: 2,
          grossTotal: 20000,
          discountTotal: 500,
          netTotal: 19500,
          lastSoldAt: '2026-11-12T21:00:00.000Z',
        },
      ];

      const summary = await service.getSummary({
        from: '2026-11-06',
        to: '2026-11-12',
      });

      expect(summary).toMatchObject({
        from: '2026-11-06',
        to: '2026-11-12',
        salesCount: 3,
        grossTotal: 25000,
        discountTotal: 500,
        netTotal: 24500,
        averageTicket: 8167,
        byPaymentMethod: [
          { paymentMethod: 'pix', salesCount: 2, total: 19500 },
          { paymentMethod: 'cash', salesCount: 1, total: 5000 },
        ],
        lastSoldAt: new Date('2026-11-12T21:00:00.000Z'),
      });
      expect(whereParams(salesBuilder)).toEqual({
        start: new Date('2026-11-06T03:00:00Z'),
        end: new Date('2026-11-13T03:00:00Z'),
      });
    });

    it('período sem vendas devolve zeros, listas vazias e lastSoldAt null', async () => {
      await expect(
        service.getSummary({ from: '1990-01-01', to: '1990-01-31' }),
      ).resolves.toEqual({
        from: '1990-01-01',
        to: '1990-01-31',
        salesCount: 0,
        grossTotal: 0,
        discountTotal: 0,
        netTotal: 0,
        averageTicket: 0,
        byPaymentMethod: [],
        topProducts: [],
        lastSoldAt: null,
      });
    });

    it('a venda das 22h da loja entra no dia dela, não no seguinte do UTC', async () => {
      await service.getSummary({ from: '2026-11-17', to: '2026-11-17' });

      const { start, end } = whereParams(salesBuilder) as {
        start: Date;
        end: Date;
      };
      // 22h de 17/11 em São Paulo é 01h de 18/11 no UTC.
      const tenPm = new Date('2026-11-18T01:00:00Z');
      expect(tenPm >= start && tenPm < end).toBe(true);
    });

    it('rejeita from depois de to com 400, sem consultar o banco', async () => {
      await expect(
        service.getSummary({ from: '2026-11-10', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(salesBuilder.getRawMany).not.toHaveBeenCalled();
      expect(itemsBuilder.getRawMany).not.toHaveBeenCalled();
    });
  });
});
