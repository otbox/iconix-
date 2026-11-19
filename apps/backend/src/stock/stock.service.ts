import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import { assertPayablePixPrice } from '../products/pricing.util.js';
import { assertPromotionFitsPrice } from '../products/promotion.util.js';
import { CreateStockMovementDto } from './dto/create-stock-movement.dto.js';
import { FindMovementsQueryDto } from './dto/find-movements-query.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { getMovementDelta, validateStockMovement } from './stock.rules.js';
import { storeDateKey } from './store-date.util.js';
import type {
  StockEntry,
  StockItem,
  StockLocation,
  StockSummary,
} from './stock.types.js';

function toStockItem(
  product: Product,
  lastEntry: StockEntry | null,
): StockItem {
  return {
    productId: product.id,
    currentStock: product.stockQuantity,
    minStock: product.minStock,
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
  ) {}

  /** Estoque de todos os produtos, com a última compra de cada um. */
  async findAll(): Promise<StockItem[]> {
    const [products, lastEntries] = await Promise.all([
      this.products.find({ order: { name: 'ASC' } }),
      this.lastEntriesByProduct(),
    ]);
    return products.map((product) =>
      toStockItem(product, lastEntries.get(product.id) ?? null),
    );
  }

  async findOne(productId: string): Promise<StockItem> {
    const product = await this.products.findOneBy({ id: productId });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    const lastEntries = await this.lastEntriesByProduct(productId);
    return toStockItem(product, lastEntries.get(productId) ?? null);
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
      // simultâneas não partem do mesmo saldo.
      const product = await manager.findOne(Product, {
        where: { id: dto.productId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!product) throw new NotFoundException('Produto não encontrado.');

      const previousStock = product.stockQuantity;
      const problem = validateStockMovement(
        previousStock,
        dto.type,
        dto.quantity,
      );
      if (problem === 'exceedsStock') {
        throw new BadRequestException(
          `O ajuste não pode tirar mais do que o estoque atual (${previousStock}).`,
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
        previousStock + getMovementDelta(previousStock, dto.type, dto.quantity);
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
      await manager.update(Product, { id: product.id }, changes);
      await manager.insert(StockMovement, {
        productId: dto.productId,
        type: dto.type,
        quantity: dto.quantity,
        previousStock,
        resultingStock,
        date: dto.date,
        supplierName: dto.supplierName ?? null,
        invoiceNumber: dto.invoiceNumber ?? null,
        unitCost: dto.unitCost ?? null,
        lot: dto.lot ?? null,
        expiresAt: dto.expiresAt ?? null,
        reason: dto.reason ?? null,
      });
    });
    return this.findOne(dto.productId);
  }

  /**
   * Histórico de movimentações, da mais nova para a mais antiga. `productId`
   * limita a um produto e `limit` às N mais novas.
   */
  findMovements(query: FindMovementsQueryDto = {}): Promise<StockMovement[]> {
    return this.movements.find({
      where: query.productId ? { productId: query.productId } : {},
      order: { createdAt: 'DESC' },
      ...(query.limit ? { take: query.limit } : {}),
    });
  }

  /** Grava mínimo, ideal e endereço do produto. Só o que vier no corpo muda. */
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

    const critical = await this.products
      .createQueryBuilder('p')
      .where('p.stockQuantity <= 0 OR p.stockQuantity < p.minStock')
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
