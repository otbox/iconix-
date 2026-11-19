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
  QueryFailedError,
  Repository,
} from 'typeorm';
import { INT4_MAX } from '../common/constants/int4.constant.js';
import { Operator } from '../operators/entities/operator.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { acceptsReceivedAmount, unitPriceFor } from './payment-methods.js';
import {
  RegisteredSaleDto,
  SaleDto,
  StockWarningDto,
} from './dto/sale-response.dto.js';
import { SaleItem } from './entities/sale-item.entity.js';
import { Sale } from './entities/sale.entity.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { storeDateKey } from '../stock/store-date.util.js';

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

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    private readonly dataSource: DataSource,
  ) {}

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
        // para duas vendas simultâneas não se travarem uma à outra.
        const products = await manager.find(Product, {
          where: { id: In(productIds) },
          order: { id: 'ASC' },
          lock: { mode: 'pessimistic_write' },
        });
        const nameById = new Map(products.map((p) => [p.id, p.name]));
        const stockById = new Map(products.map((p) => [p.id, p.stockQuantity]));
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
        const productById = new Map(products.map((p) => [p.id, p]));
        const priceMismatch = dto.items.some(
          (item) =>
            item.unitPrice !==
            unitPriceFor(
              dto.paymentMethod,
              productById.get(item.productId) as Product,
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
          soldAt: dto.soldAt ? new Date(dto.soldAt) : new Date(),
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
