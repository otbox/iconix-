import type { SaleDraft, StockWarning } from '../../domain/sale/sale.types.js';
import {
  EXAMPLE_PRODUCT_REASON,
  type ResendSummary,
} from '../../domain/sale/sync.js';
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
  /**
   * O backend recusou a venda (produto inexistente, validação), ou ela nem
   * foi, por ter produto de exemplo.
   */
  | { status: 'refused'; reason: string };

const PENDING_SALES_KEY = 'pdv.pendingSales';

// O backend só aceita productId UUID (IsUUID). Os produtos de exemplo, que o
// caixa vende quando abre sem o backend, têm id provisório ("example-tr-108"):
// venda com eles nunca vai ser aceita.
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// O 400 vem do ValidationPipe do backend, em inglês e com nome de campo.
const INVALID_SALE_REASON = 'o sistema central não aceitou os dados da venda';

function hasExampleProduct(body: BackendSaleBody): boolean {
  return body.items.some((item) => !UUID_PATTERN.test(item.productId));
}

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
  // Nem vai: o backend responderia 400 pelo productId.
  if (hasExampleProduct(body)) {
    return { status: 'refused', reason: EXAMPLE_PRODUCT_REASON };
  }
  try {
    const response = await requestBackend('/api/v1/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const saved: unknown = await response.json().catch(() => null);
    return { status: 'sent', stockWarnings: readStockWarnings(saved) };
  } catch (error) {
    if (!isRefusal(error)) return { status: 'notSent' };
    // O 404 (produto inexistente) já vem em português do backend.
    const reason = error.status === 400 ? INVALID_SALE_REASON : error.message;
    return { status: 'refused', reason };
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
 * as outras também não iam passar. As vendas com produto de exemplo não vão
 * ao backend, que nunca as aceitaria: saem da lista e ficam só no caixa (API
 * local ou navegador), para o "N pendente" poder voltar a zero.
 */
export async function resendPendingSales(): Promise<ResendSummary> {
  const pending = readPendingSales();
  const summary: ResendSummary = {
    sent: 0,
    notSent: 0,
    refused: [],
    withExampleProducts: [],
    stockWarnings: [],
  };
  const removedIds = new Set<string>();
  const toSend: PendingSale[] = [];
  for (const sale of pending) {
    if (hasExampleProduct(sale.body)) {
      summary.withExampleProducts.push(sale.number);
      removedIds.add(sale.body.id);
    } else {
      toSend.push(sale);
    }
  }

  for (const [index, sale] of toSend.entries()) {
    const result = await sendSaleToBackend(sale.body);
    if (result.status === 'notSent') {
      summary.notSent = toSend.length - index;
      break;
    }
    if (result.status === 'refused') {
      summary.refused.push({ number: sale.number, reason: result.reason });
      continue;
    }
    removedIds.add(sale.body.id);
    summary.sent += 1;
    summary.stockWarnings.push(...result.stockWarnings);
  }

  // Lê de novo: uma venda pode ter entrado na lista durante o reenvio.
  writeStoredJson(
    PENDING_SALES_KEY,
    readPendingSales().filter((sale) => !removedIds.has(sale.body.id)),
  );
  return summary;
}
