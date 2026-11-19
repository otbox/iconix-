import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Sale } from '../sales/sale.entity.js';
import { BackendClient, type StockWarning } from './backend-client.js';

// O backend só aceita productId UUID. Os produtos de exemplo, que o caixa
// vende quando abre sem o backend, têm id provisório ("example-tr-108").
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EXAMPLE_PRODUCT_REASON =
  'venda com produto de exemplo, que o sistema central não conhece';

/** Envio na hora da venda: abaixo dos 4 s que o caixa espera pela API local. */
export const IMMEDIATE_SEND_TIMEOUT_MS = 3000;
/** Envio da fila, que não segura ninguém. */
const QUEUE_SEND_TIMEOUT_MS = 10000;
const DEFAULT_SYNC_INTERVAL_MS = 15000;

export type SyncSummary = {
  /** Vendas que o backend aceitou agora. */
  sent: number;
  /** Vendas que ficaram pendentes porque o backend não respondeu. */
  notSent: number;
  /** Vendas recusadas pelo backend (continuam pendentes), com o motivo. */
  refused: Array<{ number: string; reason: string }>;
  /** Números das vendas com produto de exemplo, que ficam só no caixa. */
  localOnly: string[];
  stockWarnings: StockWarning[];
};

function hasExampleProduct(sale: Sale): boolean {
  return sale.items.some((item) => !UUID_PATTERN.test(item.productId));
}

/** Intervalo da fila (SYNC_INTERVAL_MS); 0 desliga o envio automático. */
export function syncIntervalMs(): number {
  const configured = Number(process.env.SYNC_INTERVAL_MS);
  return Number.isFinite(configured) && configured >= 0
    ? configured
    : DEFAULT_SYNC_INTERVAL_MS;
}

/**
 * Sincronização com o backend principal (#170): a cada SYNC_INTERVAL_MS, as
 * vendas ainda não enviadas vão da mais antiga para a mais nova ao
 * POST /api/v1/sales. 2xx marca `synced`; 4xx guarda o motivo e tira a venda
 * do envio automático; sem resposta, a rodada para e a próxima tenta de novo
 * (as seguintes também não iam passar).
 */
@Injectable()
export class SyncService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SyncService.name);
  private timer: NodeJS.Timeout | null = null;
  // Uma rodada por vez: a do relógio e a do "Reenviar pendentes" não mandam
  // a mesma venda duas vezes ao mesmo tempo.
  private running: Promise<unknown> = Promise.resolve();

  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    private readonly backend: BackendClient,
  ) {}

  onApplicationBootstrap(): void {
    const interval = syncIntervalMs();
    if (interval === 0) return;
    this.timer = setInterval(() => {
      this.syncPending({ includeRefused: false }).catch((error: unknown) =>
        this.logger.error(`Falha na sincronização: ${String(error)}`),
      );
    }, interval);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Manda as vendas pendentes. `includeRefused` (o "Reenviar pendentes" do
   * caixa) tenta de novo também as que o backend recusou antes.
   */
  syncPending(options: { includeRefused: boolean }): Promise<SyncSummary> {
    const next = this.running.then(() => this.runSync(options));
    this.running = next.catch(() => undefined);
    return next;
  }

  /** Tentativa na hora da venda, com tempo curto. Devolve os avisos de estoque. */
  async trySendNow(sale: Sale): Promise<StockWarning[]> {
    if (hasExampleProduct(sale)) {
      await this.markLocalOnly(sale);
      return [];
    }
    const result = await this.backend.sendSale(sale, IMMEDIATE_SEND_TIMEOUT_MS);
    await this.applyResult(sale, result);
    return result.status === 'sent' ? result.stockWarnings : [];
  }

  private async runSync({
    includeRefused,
  }: {
    includeRefused: boolean;
  }): Promise<SyncSummary> {
    const summary: SyncSummary = {
      sent: 0,
      notSent: 0,
      refused: [],
      localOnly: [],
      stockWarnings: [],
    };
    const pending = await this.salesRepository.find({
      where: {
        synced: false,
        localOnly: false,
        ...(includeRefused ? {} : { lastSyncError: IsNull() }),
      },
      order: { soldAt: 'ASC', createdAt: 'ASC' },
    });

    for (const [index, sale] of pending.entries()) {
      if (hasExampleProduct(sale)) {
        await this.markLocalOnly(sale);
        summary.localOnly.push(sale.number);
        continue;
      }
      const result = await this.backend.sendSale(sale, QUEUE_SEND_TIMEOUT_MS);
      await this.applyResult(sale, result);
      if (result.status === 'notSent') {
        summary.notSent = pending.length - index;
        break;
      }
      if (result.status === 'refused') {
        summary.refused.push({ number: sale.number, reason: result.reason });
        continue;
      }
      summary.sent += 1;
      summary.stockWarnings.push(...result.stockWarnings);
    }
    return summary;
  }

  private async markLocalOnly(sale: Sale): Promise<void> {
    sale.localOnly = true;
    sale.lastSyncError = EXAMPLE_PRODUCT_REASON;
    await this.salesRepository.update(sale.id, {
      localOnly: true,
      lastSyncError: EXAMPLE_PRODUCT_REASON,
    });
  }

  private async applyResult(
    sale: Sale,
    result: Awaited<ReturnType<BackendClient['sendSale']>>,
  ): Promise<void> {
    if (result.status === 'sent') {
      sale.synced = true;
      sale.syncedAt = new Date();
      sale.lastSyncError = null;
      await this.salesRepository.update(sale.id, {
        synced: true,
        syncedAt: sale.syncedAt,
        lastSyncError: null,
      });
    } else if (result.status === 'refused') {
      sale.lastSyncError = result.reason;
      await this.salesRepository.update(sale.id, {
        lastSyncError: result.reason,
      });
    }
  }
}
