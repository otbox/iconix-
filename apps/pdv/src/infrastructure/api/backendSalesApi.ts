import type { SaleDraft, StockWarning } from '../../domain/sale/sale.types.js';
import type { ResendSummary } from '../../domain/sale/sync.js';
import { readStoredJson, writeStoredJson } from '../browser/browserStorage.js';
import { BackendError, requestBackend } from './backendApi.js';

// Corpo do POST /api/v1/sales do backend principal (#47). Valores em centavos.
export type BackendSaleBody = {
  /** UUID gerado no terminal: o reenvio do mesmo id não duplica a venda. */
  id: string;
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  paymentMethod: 'cash';
  receivedAmount?: number;
  discount?: number;
  /** Data e hora da venda no terminal (ISO 8601). */
  soldAt?: string;
};

/** Venda que o backend ainda não aceitou, guardada no terminal. */
type PendingSale = {
  /** Número OFF-NNNN, para o operador saber qual venda foi recusada. */
  number: string;
  body: BackendSaleBody;
};

export type SendResult =
  | { status: 'sent'; stockWarnings: StockWarning[] }
  /** O backend não respondeu (fora do ar, sem internet ou erro dele). */
  | { status: 'notSent' }
  /** O backend recusou a venda (produto inexistente, validação). */
  | { status: 'refused'; reason: string };

const PENDING_SALES_KEY = 'pdv.pendingSales';

export function toBackendSaleBody(
  id: string,
  draft: SaleDraft,
  soldAt: string,
): BackendSaleBody {
  return {
    id,
    items: draft.lines.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
      unitPrice: line.product.priceInCents,
    })),
    paymentMethod: draft.paymentMethod,
    receivedAmount: draft.receivedInCents,
    // Sem desconto, o campo (opcional) não vai.
    ...(draft.discountInCents > 0 ? { discount: draft.discountInCents } : {}),
    soldAt,
  };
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

// 4xx é recusa da própria venda: reenviar igual não adianta. Tempo esgotado
// (408) e excesso de pedidos (429) valem como "não respondeu".
function isRefusal(error: unknown): error is BackendError {
  return (
    error instanceof BackendError &&
    error.status !== undefined &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

/** POST /api/v1/sales. Nunca lança: diz se a venda foi aceita, recusada ou não enviada. */
export async function sendSaleToBackend(
  body: BackendSaleBody,
): Promise<SendResult> {
  try {
    const response = await requestBackend('/api/v1/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const saved: unknown = await response.json().catch(() => null);
    return { status: 'sent', stockWarnings: readStockWarnings(saved) };
  } catch (error) {
    return isRefusal(error)
      ? { status: 'refused', reason: error.message }
      : { status: 'notSent' };
  }
}

export function readPendingSales(): PendingSale[] {
  const pending = readStoredJson<unknown>(PENDING_SALES_KEY, []);
  return Array.isArray(pending) ? (pending as PendingSale[]) : [];
}

/** "N pendente" do topo. */
export function countPendingSales(): number {
  return readPendingSales().length;
}

/** Devolve false quando o navegador não deixou guardar. */
export function queuePendingSale(sale: PendingSale): boolean {
  return writeStoredJson(PENDING_SALES_KEY, [...readPendingSales(), sale]);
}

/**
 * "Reenviar pendentes": manda as vendas guardadas no terminal, da mais
 * antiga para a mais nova. As aceitas saem da lista; as recusadas ficam,
 * para ninguém perder a venda. Se o backend não responder, para na primeira:
 * as outras também não iam passar.
 */
export async function resendPendingSales(): Promise<ResendSummary> {
  const pending = readPendingSales();
  const summary: ResendSummary = {
    sent: 0,
    notSent: 0,
    refused: [],
    stockWarnings: [],
  };
  const sentIds = new Set<string>();

  for (const [index, sale] of pending.entries()) {
    const result = await sendSaleToBackend(sale.body);
    if (result.status === 'notSent') {
      summary.notSent = pending.length - index;
      break;
    }
    if (result.status === 'refused') {
      summary.refused.push({ number: sale.number, reason: result.reason });
      continue;
    }
    sentIds.add(sale.body.id);
    summary.sent += 1;
    summary.stockWarnings.push(...result.stockWarnings);
  }

  // Lê de novo: uma venda pode ter entrado na lista durante o reenvio.
  writeStoredJson(
    PENDING_SALES_KEY,
    readPendingSales().filter((sale) => !sentIds.has(sale.body.id)),
  );
  return summary;
}
