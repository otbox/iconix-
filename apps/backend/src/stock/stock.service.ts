import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  type FindOptionsWhere,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import { assertPayablePixPrice } from '../products/pricing.util.js';
import { assertPromotionFitsPrice } from '../products/promotion.util.js';
import {
  describeUnknownCodes,
  findProductByCode,
} from '../products/product-lookup.util.js';
import { SuppliersService } from '../suppliers/suppliers.service.js';
import { CreateStockEntryBatchDto } from './dto/create-stock-entry-batch.dto.js';
import { CreateStockMovementDto } from './dto/create-stock-movement.dto.js';
import {
  FindMovementsQueryDto,
  MovementsPeriodQueryDto,
} from './dto/find-movements-query.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import {
  getMovementDelta,
  toBalanceImpact,
  validateStockMovement,
} from './stock.rules.js';
import { StockSettingsService } from './stock-settings.service.js';
import { storeDateKey } from './store-date.util.js';
import type {
  StockBalanceImpact,
  StockEntry,
  StockItem,
  StockLocation,
  StockMovementDirection,
  StockMovementType,
  StockSummary,
} from './stock.types.js';

/** O período precisa começar antes de terminar. */
function assertPeriod({ from, to }: MovementsPeriodQueryDto): void {
  if (from && to && from > to) {
    throw new BadRequestException('from não pode ser depois de to.');
  }
}

// Os dias são "AAAA-MM-DD": a ordem do texto é a ordem do calendário.
function periodCondition({ from, to }: MovementsPeriodQueryDto) {
  if (from && to) return Between(from, to);
  if (from) return MoreThanOrEqual(from);
  if (to) return LessThanOrEqual(to);
  return undefined;
}

function toStockItem(
  product: Product,
  lastEntry: StockEntry | null,
  defaultMinStock: number,
): StockItem {
  return {
    productId: product.id,
    currentStock: product.stockQuantity,
    minStock: product.minStock ?? defaultMinStock,
    productMinStock: product.minStock,
    idealStock: product.idealStock,
    unit: 'un',
    locationId: product.location,
    location: product.location,
    sublocation: product.sublocation,
    lastEntry,
  };
}

@Injectable()
export class StockService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
    @InjectRepository(StockMovement)
    private readonly movements: Repository<StockMovement>,
    private readonly suppliers: SuppliersService,
    private readonly settings: StockSettingsService,
  ) {}

  /** Estoque de todos os produtos, com a última compra de cada um. */
  async findAll(): Promise<StockItem[]> {
    const [products, lastEntries, defaultMinStock] = await Promise.all([
      this.products.find({ order: { name: 'ASC' } }),
      this.lastEntriesByProduct(),
      this.settings.getDefaultMinStock(),
    ]);
    return products.map((product) =>
      toStockItem(
        product,
        lastEntries.get(product.id) ?? null,
        defaultMinStock,
      ),
    );
  }

  async findOne(productId: string): Promise<StockItem> {
    const product = await this.products.findOneBy({ id: productId });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    const [lastEntries, defaultMinStock] = await Promise.all([
      this.lastEntriesByProduct(productId),
      this.settings.getDefaultMinStock(),
    ]);
    return toStockItem(
      product,
      lastEntries.get(productId) ?? null,
      defaultMinStock,
    );
  }

  /** Última compra (tipo purchase) de cada produto: a coluna "Última entrada". */
  private async lastEntriesByProduct(
    productId?: string,
  ): Promise<Map<string, StockEntry>> {
    const query = this.movements
      .createQueryBuilder('m')
      .distinctOn(['m.productId'])
      .where('m.type = :type', { type: 'purchase' })
      .orderBy('m.productId')
      .addOrderBy('m.date', 'DESC')
      .addOrderBy('m.createdAt', 'DESC');
    if (productId) query.andWhere('m.productId = :productId', { productId });
    const rows = await query.getMany();
    return new Map(
      rows.map((row) => [
        row.productId,
        {
          date: row.createdAt.toISOString(),
          supplierName: row.supplierName,
          invoiceNumber: row.invoiceNumber,
        },
      ]),
    );
  }

  /** Grava a movimentação e atualiza o estoque do produto na mesma transação. */
  async registerMovement(dto: CreateStockMovementDto): Promise<StockItem> {
    await this.dataSource.transaction(async (manager) => {
      // Trava o produto até o fim da transação, como na venda: duas movimentações
      // simultâneas não partem do mesmo saldo. Sem as relações eager: o LEFT
      // JOIN da subcategoria faria o Postgres recusar o FOR UPDATE.
      const product = await manager.findOne(Product, {
        where: { id: dto.productId },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!product) throw new NotFoundException('Produto não encontrado.');

      if (dto.direction !== undefined && dto.type !== 'adjustment') {
        throw new BadRequestException('direction só vale no ajuste.');
      }
      const previousStock = product.stockQuantity;
      const problem = validateStockMovement(
        previousStock,
        dto.type,
        dto.quantity,
        dto.direction,
      );
      if (problem === 'exceedsStock') {
        throw new BadRequestException(
          `A saída não pode tirar mais do que o estoque atual (${previousStock}).`,
        );
      }
      if (problem) {
        throw new BadRequestException(
          dto.type === 'inventory'
            ? 'quantity precisa ser um inteiro a partir de 0.'
            : 'quantity precisa ser um inteiro a partir de 1.',
        );
      }

      const resultingStock =
        previousStock +
        getMovementDelta(previousStock, dto.type, dto.quantity, dto.direction);
      // O custo da compra vira o custo do produto: o cadastro e a entrada não
      // podem mostrar custos diferentes. A compra também pode reprecificar o
      // produto (preço base e desconto do Pix), na mesma transação; os outros
      // tipos só mexem no estoque.
      const changes: Partial<Product> = { stockQuantity: resultingStock };
      if (dto.type === 'purchase' && dto.unitCost != null) {
        changes.costPrice = dto.unitCost;
      }
      const repricing =
        dto.basePrice !== undefined || dto.pixDiscountPercent !== undefined;
      if (repricing) {
        if (dto.type !== 'purchase') {
          throw new BadRequestException(
            'basePrice e pixDiscountPercent só valem na compra.',
          );
        }
        const basePrice = dto.basePrice ?? product.basePrice;
        const pixDiscountPercent =
          dto.pixDiscountPercent ?? product.pixDiscountPercent;
        assertPayablePixPrice(basePrice, pixDiscountPercent);
        // A promoção vigente ou agendada tem que caber no preço novo.
        assertPromotionFitsPrice(product, basePrice, pixDiscountPercent);
        changes.basePrice = basePrice;
        changes.pixDiscountPercent = pixDiscountPercent;
      }
      const supplier = await this.resolveMovementSupplier(dto, product);
      await manager.update(Product, { id: product.id }, changes);
      await manager.insert(StockMovement, {
        productId: dto.productId,
        type: dto.type,
        quantity: dto.quantity,
        previousStock,
        resultingStock,
        date: dto.date,
        supplierName: supplier.supplierName,
        supplierId: supplier.supplierId,
        invoiceNumber: dto.invoiceNumber ?? null,
        // Sem custo informado, guarda o custo atual do produto: o valor da
        // movimentação no balanço não muda se o custo mudar depois. Custo 0 é
        // "não cadastrado" (default do produto), e fica sem custo.
        unitCost:
          dto.unitCost ?? (product.costPrice > 0 ? product.costPrice : null),
        lot: dto.lot ?? null,
        expiresAt: dto.expiresAt ?? null,
        reason: dto.reason ?? null,
      });
    });
    return this.findOne(dto.productId);
  }

  /**
   * Entrada por leitura (#308): cada produto do lote entra como uma compra,
   * tudo numa transação. Os códigos são conferidos antes de gravar: um que
   * não existe dá 404 com a lista deles, e nada é gravado. O mesmo produto
   * lido em duas linhas vira uma movimentação só, com a soma.
   */
  async registerEntryBatch(
    dto: CreateStockEntryBatchDto,
  ): Promise<StockItem[]> {
    const productIds = await this.dataSource.transaction(async (manager) => {
      const quantities = new Map<string, number>();
      const unknown: string[] = [];
      for (const item of dto.items) {
        const product = item.productId
          ? await manager.findOneBy(Product, { id: item.productId })
          : await findProductByCode(
              (where) => manager.findOneBy(Product, where),
              item.code ?? '',
            );
        if (!product) {
          unknown.push(item.productId ?? item.code ?? '');
          continue;
        }
        quantities.set(
          product.id,
          (quantities.get(product.id) ?? 0) + item.quantity,
        );
      }
      if (unknown.length > 0) {
        throw new NotFoundException(describeUnknownCodes(unknown));
      }

      for (const [productId, quantity] of quantities) {
        // Trava como na movimentação avulsa: duas entradas não partem do
        // mesmo saldo. Sem as relações eager, pelo mesmo motivo da venda.
        const product = await manager.findOne(Product, {
          where: { id: productId },
          loadEagerRelations: false,
          lock: { mode: 'pessimistic_write' },
        });
        if (!product) throw new NotFoundException('Produto não encontrado.');
        if (
          validateStockMovement(product.stockQuantity, 'purchase', quantity)
        ) {
          throw new BadRequestException(
            'quantity precisa ser um inteiro a partir de 1.',
          );
        }
        const previousStock = product.stockQuantity;
        const resultingStock = previousStock + quantity;
        const supplier = await this.resolveMovementSupplier(
          {
            type: 'purchase',
            supplierId: dto.supplierId,
            supplierName: dto.supplierName,
          },
          product,
        );
        await manager.update(
          Product,
          { id: productId },
          { stockQuantity: resultingStock },
        );
        await manager.insert(StockMovement, {
          productId,
          type: 'purchase',
          quantity,
          previousStock,
          resultingStock,
          date: dto.date,
          supplierName: supplier.supplierName,
          supplierId: supplier.supplierId,
          invoiceNumber: dto.invoiceNumber ?? null,
          // Como na compra sem custo informado: o custo atual do produto.
          unitCost: product.costPrice > 0 ? product.costPrice : null,
          lot: null,
          expiresAt: null,
          reason: dto.reason ?? 'Entrada por leitura',
        });
      }
      return [...quantities.keys()];
    });
    return Promise.all(productIds.map((id) => this.findOne(id)));
  }

  /**
   * Fornecedor que a movimentação guarda (#306). O texto livre (#258)
   * continua valendo como veio; o supplierId informado precisa existir (400)
   * e dá o nome quando o texto não vem; na compra sem nenhum dos dois, vale o
   * fornecedor do produto.
   */
  private async resolveMovementSupplier(
    dto: Pick<CreateStockMovementDto, 'type' | 'supplierId' | 'supplierName'>,
    product: Product,
  ): Promise<{ supplierId: string | null; supplierName: string | null }> {
    const typedName = dto.supplierName?.trim() || null;
    if (dto.supplierId) {
      if (dto.type !== 'purchase' && dto.type !== 'supplier_return') {
        throw new BadRequestException(
          'supplierId só vale na compra e na devolução ao fornecedor.',
        );
      }
      const supplier = await this.suppliers.findForLink(dto.supplierId);
      return {
        supplierId: supplier.id,
        supplierName: typedName ?? supplier.name,
      };
    }
    if (dto.type === 'purchase' && !typedName && product.supplierId) {
      const supplier = (
        await this.suppliers.findByIds([product.supplierId])
      ).get(product.supplierId);
      if (supplier) {
        return { supplierId: supplier.id, supplierName: supplier.name };
      }
    }
    return { supplierId: null, supplierName: typedName };
  }

  /**
   * Histórico de movimentações, da mais nova para a mais antiga. `productId`
   * limita a um produto, `type` a um tipo, `from`/`to` ao período (dia da
   * movimentação, com as duas pontas) e `limit` às N mais novas.
   */
  async findMovements(
    query: FindMovementsQueryDto = {},
  ): Promise<StockMovement[]> {
    assertPeriod(query);
    const where: FindOptionsWhere<StockMovement> = {};
    if (query.productId) where.productId = query.productId;
    if (query.type) where.type = query.type;
    const date = periodCondition(query);
    if (date) where.date = date;
    return this.movements.find({
      where,
      order: { createdAt: 'DESC' },
      ...(query.limit ? { take: query.limit } : {}),
    });
  }

  /**
   * "Impacto no Balanço" do período: entradas, perdas, vendas e devoluções
   * ao fornecedor, ao custo. O valor de cada movimentação é a diferença que
   * ela fez no estoque (no inventário, contado menos o que havia) vezes o
   * custo guardado nela ou, nas antigas sem custo, o atual do produto.
   */
  async getBalanceImpact(
    period: MovementsPeriodQueryDto = {},
  ): Promise<StockBalanceImpact> {
    assertPeriod(period);
    const delta = '(m.resultingStock - m.previousStock)';
    const cost = 'COALESCE(m.unitCost, NULLIF(p.costPrice, 0))';
    const query = this.movements
      .createQueryBuilder('m')
      .leftJoin(Product, 'p', 'p.id = m.productId')
      .select('m.type', 'type')
      .addSelect(`CASE WHEN ${delta} > 0 THEN 'in' ELSE 'out' END`, 'direction')
      .addSelect('COUNT(*)', 'count')
      .addSelect(`COALESCE(SUM(ABS(${delta})), 0)`, 'units')
      .addSelect(`COALESCE(SUM(ABS(${delta}) * ${cost}), 0)`, 'value')
      .addSelect(`COUNT(*) FILTER (WHERE ${cost} IS NULL)`, 'withoutCost')
      .where(`${delta} <> 0`)
      .groupBy('m.type')
      .addGroupBy('direction');
    if (period.from) query.andWhere('m.date >= :from', { from: period.from });
    if (period.to) query.andWhere('m.date <= :to', { to: period.to });
    const rows = await query.getRawMany<{
      type: StockMovementType;
      direction: StockMovementDirection;
      count: string;
      units: string;
      value: string;
      withoutCost: string;
    }>();
    return toBalanceImpact(
      rows.map((row) => ({
        type: row.type,
        direction: row.direction,
        count: Number(row.count),
        units: Number(row.units),
        value: Number(row.value),
        withoutCost: Number(row.withoutCost),
      })),
      { from: period.from ?? null, to: period.to ?? null },
    );
  }

  /**
   * Grava mínimo, ideal e endereço do produto. Só o que vier no corpo muda;
   * o mínimo null volta ao padrão da loja.
   */
  async updateStock(
    productId: string,
    dto: UpdateStockDto,
  ): Promise<StockItem> {
    const changes: Partial<Product> = { minStock: dto.minStock };
    if (dto.idealStock !== undefined) changes.idealStock = dto.idealStock;
    if (dto.location !== undefined) changes.location = dto.location;
    if (dto.sublocation !== undefined) changes.sublocation = dto.sublocation;

    const result = await this.products.update({ id: productId }, changes);
    if (result.affected === 0) {
      throw new NotFoundException('Produto não encontrado.');
    }
    return this.findOne(productId);
  }

  /** Locais do filtro "Local": os endereços que os produtos já têm. */
  async findLocations(): Promise<StockLocation[]> {
    const rows = await this.products
      .createQueryBuilder('p')
      .select('DISTINCT p.location', 'location')
      .where('p.location IS NOT NULL')
      .orderBy('p.location', 'ASC')
      .getRawMany<{ location: string }>();
    return rows.map(({ location }) => ({ id: location, name: location }));
  }

  /** Indicadores do topo da tela de estoque. */
  async getSummary(): Promise<StockSummary> {
    const today = storeDateKey(new Date());

    // Crítico: saldo no mínimo ou abaixo. Sem mínimo próprio, vale o da
    // loja. Com mínimo 0, só o zerado (ou negativo) entra.
    const defaultMinStock = await this.settings.getDefaultMinStock();
    const critical = await this.products
      .createQueryBuilder('p')
      .where('p.stockQuantity <= COALESCE(p.minStock, :defaultMinStock)', {
        defaultMinStock,
      })
      .getCount();

    const todayEntries = await this.movements
      .createQueryBuilder('m')
      .select('COALESCE(SUM(m.quantity), 0)', 'units')
      .addSelect('ARRAY_AGG(DISTINCT m.invoiceNumber)', 'invoiceNumbers')
      .where('m.type IN (:...types)', { types: ['purchase', 'return'] })
      .andWhere('m.date = :today', { today })
      .getRawOne<{ units: string; invoiceNumbers: (string | null)[] | null }>();

    // Sem medição de acurácia no sistema, o número não é inventado.
    const lastCount = await this.movements.findOne({
      where: { type: 'inventory' },
      order: { createdAt: 'DESC' },
    });
    const lastCountAt = lastCount?.createdAt.toISOString() ?? null;

    return {
      critical,
      todayEntries: {
        units: Number(todayEntries?.units ?? 0),
        invoiceNumbers: (todayEntries?.invoiceNumbers ?? []).filter(
          (number): number is string => Boolean(number),
        ),
      },
      inventoryAccuracy: null,
      lastCountAt,
      lastInventoryAt: lastCountAt,
    };
  }
}
