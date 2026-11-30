import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import type { StockWarning } from '../sync/backend-client.js';
import { SyncService } from '../sync/sync.service.js';
import { CreateSaleDto, INT4_MAX } from './dto/create-sale.dto.js';
import { acceptsReceivedAmount } from './payment-methods.js';
import { Sale } from './sale.entity.js';

export type RegisterSaleResult = {
  sale: Sale;
  /** false quando a venda já estava gravada (o mesmo id de novo). */
  created: boolean;
  /** Avisos de estoque do backend, quando ele aceitou a venda na hora. */
  stockWarnings: StockWarning[];
};

// Chave primária repetida no SQLite: dois envios da mesma venda juntos.
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    /UNIQUE|PRIMARY KEY/i.test(String(error.message))
  );
}

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    private readonly syncService: SyncService,
  ) {}

  /**
   * Grava a venda no computador do caixa e tenta mandá-la ao backend na
   * hora, com tempo curto. Sem resposta, ela fica `synced: false` para a
   * fila. Gravar o mesmo id de novo devolve a venda que já estava gravada.
   */
  async register(dto: CreateSaleDto): Promise<RegisterSaleResult> {
    const existing = await this.salesRepository.findOneBy({ id: dto.id });
    if (existing) return { sale: existing, created: false, stockWarnings: [] };

    const subtotal = dto.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );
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
    const total = subtotal - discount;
    // Recebido e troco só existem no dinheiro.
    const receivedAmount = acceptsReceivedAmount(dto.paymentMethod)
      ? (dto.receivedAmount ?? null)
      : null;

    const sale = this.salesRepository.create({
      id: dto.id,
      number: dto.number,
      items: dto.items.map((item) => ({
        productId: item.productId,
        name: item.name ?? null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      subtotal,
      discount,
      total,
      paymentMethod: dto.paymentMethod,
      receivedAmount,
      changeAmount:
        receivedAmount === null ? null : Math.max(receivedAmount - total, 0),
      operatorId: dto.operatorId ?? null,
      operatorName: dto.operatorName ?? null,
      soldAt: dto.soldAt ? new Date(dto.soldAt) : new Date(),
      synced: false,
      syncedAt: null,
      lastSyncError: null,
      localOnly: false,
    });

    try {
      // insert, e não save: com o id vindo do terminal, o save faria um
      // UPDATE se a venda já existisse.
      await this.salesRepository.insert(sale);
    } catch (error) {
      if (isUniqueViolation(error)) {
        const saved = await this.salesRepository.findOneBy({ id: dto.id });
        if (saved) return { sale: saved, created: false, stockWarnings: [] };
      }
      throw error;
    }

    const saved = await this.salesRepository.findOneByOrFail({ id: dto.id });
    const stockWarnings = await this.syncService.trySendNow(saved);
    return { sale: saved, created: true, stockWarnings };
  }

  /**
   * As vendas gravadas, da mais nova para a mais antiga. `synced: false`
   * lista as que ainda vão para o backend (o "N pendente" do caixa): as com
   * produto de exemplo, que ficam só no caixa, não entram.
   */
  findAll(synced?: boolean): Promise<Sale[]> {
    return this.salesRepository.find({
      where:
        synced === undefined
          ? {}
          : synced
            ? { synced: true }
            : { synced: false, localOnly: false },
      order: { soldAt: 'DESC', createdAt: 'DESC' },
    });
  }
}
