import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  In,
  LessThan,
  type ObjectLiteral,
  QueryFailedError,
  Repository,
  type SelectQueryBuilder,
} from 'typeorm';
import { INT4_MAX } from '../common/constants/int4.constant.js';
import { Operator } from '../operators/entities/operator.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { acceptsReceivedAmount, unitPriceFor } from './payment-methods.js';
import {
  DEFAULT_SALES_LIMIT,
  DEFAULT_TOP_PRODUCTS_LIMIT,
  FindSalesQueryDto,
  SalesDateRangeQueryDto,
  SalesPeriodQueryDto,
  TopProductsQueryDto,
} from './dto/find-sales-query.dto.js';
import {
  SaleListDto,
  SaleListItemDto,
  TopProductDto,
} from './dto/sale-list-response.dto.js';
import {
  RegisteredSaleDto,
  SaleDto,
  StockWarningDto,
} from './dto/sale-response.dto.js';
import {
  PaymentMethodSummaryDto,
  SalesSummaryDto,
} from './dto/sales-summary.dto.js';
import { SaleItem } from './entities/sale-item.entity.js';
import type { PaymentMethod } from './payment-methods.js';
import { Sale } from './entities/sale.entity.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { storeDateKey } from '../stock/store-date.util.js';
import { resolveSalesDays, resolveSalesPeriod } from './sales-period.util.js';

// Código do Postgres para violação de chave única/primária.
const UNIQUE_VIOLATION = '23505';

export type RegisterSaleResult = {
  sale: RegisteredSaleDto;
  /** false quando a venda já estava gravada (reenvio do mesmo id). */
  created: boolean;
};

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as { code?: string } | undefined;
  return driverError?.code === UNIQUE_VIOLATION;
}

/** Produtos da lista que estão com o estoque abaixo de zero. */
async function findStockWarnings(
  manager: EntityManager,
  productIds: string[],
): Promise<StockWarningDto[]> {
  const products = await manager.find(Product, {
    select: { id: true, name: true, stockQuantity: true },
    where: { id: In(productIds), stockQuantity: LessThan(0) },
    order: { name: 'ASC' },
  });
  return products.map(({ id, name, stockQuantity }) => ({
    productId: id,
    name,
    stockQuantity,
  }));
}

/**
 * Filtros comuns à listagem e aos mais vendidos: o período (por soldAt) e a
 * forma de pagamento. Os dois respondem ao mesmo período, então mudam juntos.
 */
function applyPeriodFilters<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  saleAlias: string,
  query: SalesPeriodQueryDto,
): void {
  const { start, end } = resolveSalesPeriod(query.from, query.to);
  builder.where(
    `${saleAlias}.soldAt >= :start AND ${saleAlias}.soldAt < :end`,
    { start, end },
  );
  if (query.paymentMethod) {
    builder.andWhere(`${saleAlias}.paymentMethod = :paymentMethod`, {
      paymentMethod: query.paymentMethod,
    });
  }
}

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    @InjectRepository(SaleItem)
    private readonly saleItemsRepository: Repository<SaleItem>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Vendas do período (por soldAt, dias da loja), da mais recente para a
   * mais antiga, uma página por vez. Período sem vendas devolve lista vazia.
   */
  async findAll(query: FindSalesQueryDto): Promise<SaleListDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? DEFAULT_SALES_LIMIT;
    const builder = this.salesRepository.createQueryBuilder('sale');
    applyPeriodFilters(builder, 'sale', query);
    if (query.productId) {
      // O item guarda o productId mesmo depois de o produto ser excluído.
      builder.andWhere(
        'EXISTS (SELECT 1 FROM sale_items si WHERE si."saleId" = sale.id AND si."productId" = :productId)',
        { productId: query.productId },
      );
    }
    const [sales, totalCount] = await builder
      .orderBy('sale.soldAt', 'DESC')
      .addOrderBy('sale.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const unitsBySale = await this.countUnits(sales.map((sale) => sale.id));
    const items = sales.map((sale) =>
      Object.assign(new SaleListItemDto(), {
        id: sale.id,
        soldAt: sale.soldAt,
        subtotal: sale.subtotal,
        discount: sale.discount,
        total: sale.total,
        paymentMethod: sale.paymentMethod,
        itemsCount: unitsBySale.get(sale.id) ?? 0,
      }),
    );
    return Object.assign(new SaleListDto(), {
      items,
      totalCount,
      page,
      limit,
    });
  }

  /**
   * Produtos mais vendidos do período, por unidades (desempate pelo valor e
   * pelo nome). O nome é o da venda mais recente do produto.
   */
  async findTopProducts(query: TopProductsQueryDto): Promise<TopProductDto[]> {
    const builder = this.saleItemsRepository
      .createQueryBuilder('item')
      .innerJoin('item.sale', 'sale')
      .select('item.productId', 'productId')
      .addSelect('(ARRAY_AGG(item.name ORDER BY sale.soldAt DESC))[1]', 'name')
      .addSelect('SUM(item.quantity)', 'unitsSold')
      .addSelect(
        'SUM(CAST(item.quantity AS bigint) * item.unitPrice)',
        'revenue',
      );
    applyPeriodFilters(builder, 'sale', query);
    const rows = await builder
      .groupBy('item.productId')
      .orderBy('"unitsSold"', 'DESC')
      .addOrderBy('"revenue"', 'DESC')
      .addOrderBy('"name"', 'ASC')
      .limit(query.limit ?? DEFAULT_TOP_PRODUCTS_LIMIT)
      .getRawMany<{
        productId: string;
        name: string;
        unitsSold: string | number;
        revenue: string | number;
      }>();

    // SUM volta como texto (bigint) no driver do Postgres.
    return rows.map((row) =>
      Object.assign(new TopProductDto(), {
        productId: row.productId,
        name: row.name,
        quantity: Number(row.unitsSold),
        total: Number(row.revenue),
      }),
    );
  }

  /**
   * Resumo do período para o painel: contagem, totais, ticket médio, a
   * divisão por forma de pagamento e os mais vendidos. Uma consulta agrupada
   * por forma de pagamento dá os números; os totais gerais são a soma dela.
   */
  async getSummary(query: SalesDateRangeQueryDto): Promise<SalesSummaryDto> {
    const days = resolveSalesDays(query.from, query.to);
    const builder = this.salesRepository
      .createQueryBuilder('sale')
      .select('sale.paymentMethod', 'paymentMethod')
      .addSelect('COUNT(*)', 'salesCount')
      .addSelect('SUM(CAST(sale.subtotal AS bigint))', 'grossTotal')
      .addSelect('SUM(CAST(sale.discount AS bigint))', 'discountTotal')
      .addSelect('SUM(CAST(sale.total AS bigint))', 'netTotal')
      .addSelect('MAX(sale.soldAt)', 'lastSoldAt');
    applyPeriodFilters(builder, 'sale', days);
    const rows = await builder.groupBy('sale.paymentMethod').getRawMany<{
      paymentMethod: PaymentMethod;
      salesCount: string | number;
      grossTotal: string | number;
      discountTotal: string | number;
      netTotal: string | number;
      lastSoldAt: Date | string | null;
    }>();

    // COUNT e SUM voltam como texto (bigint) no driver do Postgres.
    const groups = rows.map((row) => ({
      paymentMethod: row.paymentMethod,
      salesCount: Number(row.salesCount),
      grossTotal: Number(row.grossTotal),
      discountTotal: Number(row.discountTotal),
      netTotal: Number(row.netTotal),
      lastSoldAt: row.lastSoldAt ? new Date(row.lastSoldAt) : null,
    }));
    const sum = (field: 'salesCount' | 'grossTotal' | 'discountTotal') =>
      groups.reduce((total, group) => total + group[field], 0);
    const salesCount = sum('salesCount');
    const grossTotal = sum('grossTotal');
    const discountTotal = sum('discountTotal');
    const netTotal = grossTotal - discountTotal;
    const lastSoldAt = groups.reduce<Date | null>(
      (latest, group) =>
        group.lastSoldAt && (!latest || group.lastSoldAt > latest)
          ? group.lastSoldAt
          : latest,
      null,
    );

    const topProducts = await this.findTopProducts(days);
    return Object.assign(new SalesSummaryDto(), {
      from: days.from,
      to: days.to,
      salesCount,
      grossTotal,
      discountTotal,
      netTotal,
      averageTicket: salesCount === 0 ? 0 : Math.round(netTotal / salesCount),
      byPaymentMethod: groups
        .sort((a, b) => b.netTotal - a.netTotal)
        .map((group) =>
          Object.assign(new PaymentMethodSummaryDto(), {
            paymentMethod: group.paymentMethod,
            salesCount: group.salesCount,
            total: group.netTotal,
          }),
        ),
      topProducts,
      lastSoldAt,
    });
  }

  /** Unidades vendidas de cada venda da lista, pelo id da venda. */
  private async countUnits(saleIds: string[]): Promise<Map<string, number>> {
    if (saleIds.length === 0) return new Map();
    const rows = await this.saleItemsRepository
      .createQueryBuilder('item')
      .select('item.saleId', 'saleId')
      .addSelect('SUM(item.quantity)', 'units')
      .where('item.saleId IN (:...saleIds)', { saleIds })
      .groupBy('item.saleId')
      .getRawMany<{ saleId: string; units: string | number }>();
    return new Map(rows.map((row) => [row.saleId, Number(row.units)]));
  }

  /**
   * Grava a venda e desconta o estoque numa transação. Nunca bloqueia por
   * falta de saldo; os produtos que ficam abaixo de zero voltam em
   * stockWarnings. Reenviar o mesmo id devolve a venda já gravada.
   */
  async register(dto: CreateSaleDto): Promise<RegisterSaleResult> {
    const alreadySaved = await this.findRegisteredSale(dto.id);
    if (alreadySaved) return alreadySaved;

    const subtotal = dto.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );
    // Cada campo já vem limitado pelo DTO, mas a soma dos itens ainda pode
    // passar do que a coluna int do Postgres guarda. Como o preço é ao menos
    // 1, isso também limita a quantidade descontada de cada produto.
    if (subtotal > INT4_MAX) {
      throw new BadRequestException(
        'O subtotal da venda passa do valor máximo aceito.',
      );
    }
    const discount = dto.discount ?? 0;
    if (discount > subtotal) {
      throw new BadRequestException(
        'discount não pode ser maior que o subtotal da venda.',
      );
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        // O nome do operador é copiado para a venda: renomeá-lo depois não
        // muda as vendas antigas. Um id que não existe recusa a venda antes
        // de gravar ou baixar qualquer coisa.
        const operator = dto.operatorId
          ? await manager.findOne(Operator, {
              select: { id: true, name: true },
              where: { id: dto.operatorId },
            })
          : null;
        if (dto.operatorId && !operator) {
          throw new BadRequestException(
            `Operador não encontrado: ${dto.operatorId}.`,
          );
        }

        const quantityByProduct = new Map<string, number>();
        for (const item of dto.items) {
          quantityByProduct.set(
            item.productId,
            (quantityByProduct.get(item.productId) ?? 0) + item.quantity,
          );
        }
        const productIds = [...quantityByProduct.keys()];

        // Trava os produtos até o fim da transação, sempre na ordem do id,
        // para duas vendas simultâneas não se travarem uma à outra. Sem as
        // relações eager (a subcategoria): o LEFT JOIN delas impediria o
        // Postgres de aplicar o FOR UPDATE ("nullable side of an outer join"),
        // e a venda só precisa das colunas do próprio produto.
        const products = await manager.find(Product, {
          where: { id: In(productIds) },
          order: { id: 'ASC' },
          loadEagerRelations: false,
          lock: { mode: 'pessimistic_write' },
        });
        const nameById = new Map(products.map((p) => [p.id, p.name]));
        const stockById = new Map(products.map((p) => [p.id, p.stockQuantity]));
        // O custo do produto na hora da venda: a baixa entra no balanço ao
        // custo (#180). Custo 0 é "não cadastrado".
        const costById = new Map(
          products.map((p) => [p.id, p.costPrice > 0 ? p.costPrice : null]),
        );
        const missing = productIds.filter((id) => !nameById.has(id));
        if (missing.length > 0) {
          throw new NotFoundException(
            `Produto não encontrado: ${missing.join(', ')}.`,
          );
        }

        // PROVISÓRIO (#234): o preço cobrado é conferido com o da forma de
        // pagamento, mas a venda não é recusada por isso. Uma venda feita
        // sem internet pode chegar com o preço de antes de um reajuste: ela
        // é aceita como foi cobrada no balcão e fica marcada.
        // O preço conferido é o em vigor na hora da venda (com a promoção
        // do dia, #243), não o de agora.
        const soldAt = dto.soldAt ? new Date(dto.soldAt) : new Date();
        const productById = new Map(products.map((p) => [p.id, p]));
        const priceMismatch = dto.items.some(
          (item) =>
            item.unitPrice !==
            unitPriceFor(
              dto.paymentMethod,
              productById.get(item.productId) as Product,
              soldAt,
            ),
        );

        const sale = {
          id: dto.id,
          subtotal,
          discount,
          total: subtotal - discount,
          paymentMethod: dto.paymentMethod,
          // Recebido e troco só existem no dinheiro.
          receivedAmount: acceptsReceivedAmount(dto.paymentMethod)
            ? (dto.receivedAmount ?? null)
            : null,
          priceMismatch,
          soldAt,
          operatorId: operator?.id ?? null,
          operatorName: operator?.name ?? null,
        };
        const items = dto.items.map((item) => ({
          saleId: dto.id,
          productId: item.productId,
          name: nameById.get(item.productId) as string,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }));

        // insert, e não save: com o id vindo do terminal, o save faria um
        // UPDATE se a venda já existisse, em vez de esbarrar na chave.
        await manager.insert(Sale, sale);
        await manager.insert(SaleItem, items);
        // A baixa também entra no histórico do estoque, uma linha por produto,
        // com o saldo lido sob o lock acima.
        const movements = [...quantityByProduct].map(
          ([productId, quantity]) => {
            const previousStock = stockById.get(productId) as number;
            return {
              productId,
              type: 'sale' as const,
              quantity,
              previousStock,
              resultingStock: previousStock - quantity,
              date: storeDateKey(sale.soldAt),
              unitCost: costById.get(productId) ?? null,
              reason: `Venda ${dto.id}`,
            };
          },
        );
        await manager.insert(StockMovement, movements);
        for (const [productId, quantity] of quantityByProduct) {
          await manager.decrement(
            Product,
            { id: productId },
            'stockQuantity',
            quantity,
          );
        }

        const stockWarnings = await findStockWarnings(manager, productIds);
        return {
          sale: RegisteredSaleDto.fromRegisteredSale(
            { ...sale, items },
            stockWarnings,
          ),
          created: true,
        };
      });
    } catch (error) {
      // Dois envios da mesma venda ao mesmo tempo: o segundo esbarra na
      // chave primária, a transação dele é desfeita e ele devolve a venda
      // que o primeiro gravou.
      if (isUniqueViolation(error)) {
        const saved = await this.findRegisteredSale(dto.id);
        if (saved) return saved;
      }
      throw error;
    }
  }

  async findOne(id: string): Promise<SaleDto> {
    const sale = await this.findSaleWithItems(id);
    if (!sale) {
      throw new NotFoundException(`Venda ${id} não encontrada.`);
    }
    return SaleDto.fromSale(sale);
  }

  private findSaleWithItems(id: string): Promise<Sale | null> {
    return this.salesRepository.findOne({
      where: { id },
      relations: { items: true },
    });
  }

  private async findRegisteredSale(
    id: string,
  ): Promise<RegisterSaleResult | null> {
    const sale = await this.findSaleWithItems(id);
    if (!sale) return null;

    const stockWarnings = await findStockWarnings(
      this.dataSource.manager,
      sale.items.map((item) => item.productId),
    );
    return {
      sale: RegisteredSaleDto.fromRegisteredSale(sale, stockWarnings),
      created: false,
    };
  }
}
