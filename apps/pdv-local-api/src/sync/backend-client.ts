import { Injectable } from '@nestjs/common';
import { acceptsReceivedAmount } from '../sales/payment-methods.js';
import type { Sale } from '../sales/sale.entity.js';

/** Produto que a venda deixou com estoque negativo (aviso do backend). */
export type StockWarning = {
  productId: string;
  name: string;
  stockQuantity: number;
};

export type SendResult =
  | { status: 'sent'; stockWarnings: StockWarning[] }
  /** O backend não respondeu a tempo, ou respondeu 5xx, 408 ou 429. */
  | { status: 'notSent' }
  /** O backend recusou a venda (4xx): reenviar igual não adianta. */
  | { status: 'refused'; reason: string };

// Só os campos que o POST /api/v1/sales do backend aceita: o
// ValidationPipe dele recusa campo a mais (forbidNonWhitelisted).
export type BackendSaleBody = {
  id: string;
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  paymentMethod: Sale['paymentMethod'];
  receivedAmount?: number;
  discount?: number;
  soldAt: string;
  operatorId?: string;
};

/** URL do backend principal, sem o /api/v1 (ex.: http://localhost:3000). */
export function backendUrl(): string {
  return (process.env.BACKEND_URL?.trim() || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
}

export function toBackendSaleBody(sale: Sale): BackendSaleBody {
  return {
    id: sale.id,
    items: sale.items.map(({ productId, quantity, unitPrice }) => ({
      productId,
      quantity,
      unitPrice,
    })),
    paymentMethod: sale.paymentMethod,
    ...(acceptsReceivedAmount(sale.paymentMethod) &&
    sale.receivedAmount !== null
      ? { receivedAmount: sale.receivedAmount }
      : {}),
    ...(sale.discount > 0 ? { discount: sale.discount } : {}),
    soldAt: new Date(sale.soldAt).toISOString(),
    ...(sale.operatorId ? { operatorId: sale.operatorId } : {}),
  };
}

async function readReason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    const message = Array.isArray(body.message)
      ? body.message.join(' ')
      : body.message;
    if (message) return message;
  } catch {
    // Sem corpo legível: fica o código.
  }
  return `O sistema central respondeu ${response.status}.`;
}

function readStockWarnings(body: unknown): StockWarning[] {
  const warnings = (body as { stockWarnings?: unknown } | null)?.stockWarnings;
  if (!Array.isArray(warnings)) return [];
  return warnings.filter(
    (warning): warning is StockWarning =>
      typeof warning?.name === 'string' &&
      typeof warning?.stockQuantity === 'number',
  );
}

@Injectable()
export class BackendClient {
  /** POST /api/v1/sales. Nunca lança: diz se a venda foi aceita, recusada ou não enviada. */
  async sendSale(sale: Sale, timeoutMs: number): Promise<SendResult> {
    let response: Response;
    try {
      response = await fetch(`${backendUrl()}/api/v1/sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toBackendSaleBody(sale)),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return { status: 'notSent' };
    }

    if (response.ok) {
      const body: unknown = await response.json().catch(() => null);
      return { status: 'sent', stockWarnings: readStockWarnings(body) };
    }
    // Tempo esgotado (408) e excesso de pedidos (429) valem como "não
    // respondeu"; os outros 4xx são recusa da própria venda.
    const { status } = response;
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
      return { status: 'refused', reason: await readReason(response) };
    }
    return { status: 'notSent' };
  }
}
