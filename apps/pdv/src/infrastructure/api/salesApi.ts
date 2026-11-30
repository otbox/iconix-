import {
  acceptsReceivedAmount,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '../../domain/sale/payment.js';
import {
  formatSaleNumber,
  type RegisteredSale,
  type SaleDraft,
  type StockWarning,
} from '../../domain/sale/sale.types.js';
import type { ResendSummary } from '../../domain/sale/sync.js';
import {
  readStoredJson,
  removeStored,
  writeStoredJson,
} from '../browser/browserStorage.js';
import { LocalApiError, requestLocalApi } from './localApi.js';

// Venda completa só na pdv-local-api (#170/#172): ela grava a venda no
// computador do caixa e é quem a manda ao backend principal, na hora ou pela
// fila dela. O caixa não fala mais com o POST /api/v1/sales.

/**
 * Corpo do POST /sales da pdv-local-api
 * (apps/pdv-local-api/src/sales/dto/create-sale.dto.ts). Valores em centavos.
 */
export type LocalSaleBody = {
  /** UUID gerado no terminal: o mesmo id na API local e no backend. */
  id: string;
  /** Número do terminal, ex.: "OFF-0042". */
  number: string;
  items: Array<{
    productId: string;
    /** Ausente só nas vendas antigas que estavam pendentes no navegador. */
    name?: string;
    quantity: number;
    /** Preço cobrado na forma de pagamento, em centavos. */
    unitPrice: number;
  }>;
  paymentMethod: PaymentMethod;
  /** Só no dinheiro. */
  receivedAmount?: number;
  discount?: number;
  /** Data e hora da venda no terminal (ISO 8601). */
  soldAt: string;
  operatorId?: string;
  operatorName?: string;
};

// O que o caixa lê da venda que a API local devolve.
type LocalApiSale = {
  id?: string;
  synced?: boolean;
  stockWarnings?: unknown;
};

// Resultado do POST /sales/sync da API local (SyncSummary).
type LocalSyncSummary = {
  sent?: number;
  notSent?: number;
  refused?: Array<{ number: string; reason: string }>;
  localOnly?: string[];
  stockWarnings?: unknown;
};

const STORAGE_KEYS = {
  saleSequence: 'pdv.saleSequence',
  /** Vendas que a API local ainda não recebeu (ela estava fora do ar). */
  unsentSales: 'pdv.unsentSales',
} as const;

// Chaves das versões anteriores do caixa, que mandava a venda ao backend em
// paralelo e guardava no navegador o que ficou para trás. As vendas delas
// passam para a fila da API local na primeira leitura; depois as chaves
// saem. A `pdv.saleExtras` só completava vendas que já estão na API local.
const LEGACY_KEYS = {
  pendingSales: 'pdv.pendingSales',
  browserSales: 'pdv.browserSales',
  saleExtras: 'pdv.saleExtras',
} as const;

// O 400 vem do ValidationPipe da API local, em inglês e com nome de campo.
const INVALID_SALE_REASON = 'o serviço local não aceitou os dados da venda';

// Só é usado quando o navegador não deixa guardar o contador.
let sequenceWithoutStorage = 0;

// PROVISÓRIO: o número OFF-NNNN sai de um contador do terminal até a API
// local gerar o sequencial da venda.
function takeNextSaleNumber(): string {
  const stored = readStoredJson<unknown>(STORAGE_KEYS.saleSequence, null);
  const lastStored =
    Number.isSafeInteger(stored) && (stored as number) >= 0
      ? (stored as number)
      : 0;
  let next = lastStored + 1;
  if (!writeStoredJson(STORAGE_KEYS.saleSequence, next)) {
    next = Math.max(next, sequenceWithoutStorage + 1);
    sequenceWithoutStorage = next;
  }
  return formatSaleNumber(next);
}

// O id da venda é gerado no terminal, para a API local e o backend
// reconhecerem o reenvio. Fora de contexto seguro (http por IP na rede), o
// navegador não tem randomUUID: o id sai no mesmo formato (UUID v4) pelo
// getRandomValues.
function createSaleId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function toLocalSaleBody(
  id: string,
  number: string,
  draft: SaleDraft,
  soldAt: string,
): LocalSaleBody {
  return {
    id,
    number,
    items: draft.lines.map((line) => ({
      productId: line.product.id,
      name: line.product.name,
      quantity: line.quantity,
      unitPrice: line.product.priceInCents,
    })),
    paymentMethod: draft.paymentMethod,
    // Recebido só no dinheiro; sem desconto, o campo (opcional) não vai.
    ...(acceptsReceivedAmount(draft.paymentMethod) &&
    draft.receivedInCents !== null
      ? { receivedAmount: draft.receivedInCents }
      : {}),
    ...(draft.discountInCents > 0 ? { discount: draft.discountInCents } : {}),
    soldAt,
    operatorId: draft.operatorId,
    operatorName: draft.operatorName,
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

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

type PostResult =
  | { status: 'saved'; sale: LocalApiSale | null }
  /** A API local não respondeu (fora do ar, tempo esgotado ou erro dela). */
  | { status: 'noResponse' }
  /** A API local recusou a venda (4xx): reenviar igual não adianta. */
  | { status: 'refused'; reason: string };

function isRefusal(error: unknown): error is LocalApiError {
  return (
    error instanceof LocalApiError &&
    error.status !== undefined &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

/** POST /sales. O mesmo id de novo devolve a venda já gravada (200). */
async function postSale(body: LocalSaleBody): Promise<PostResult> {
  try {
    const response = await requestLocalApi('/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: 'saved', sale: await readJson<LocalApiSale>(response) };
  } catch (error) {
    if (!isRefusal(error)) return { status: 'noResponse' };
    const reason = error.status === 400 ? INVALID_SALE_REASON : error.message;
    return { status: 'refused', reason };
  }
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return PAYMENT_METHODS.includes(value as PaymentMethod);
}

function isValidDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime());
}

// Venda pendente da versão anterior: o corpo do POST /api/v1/sales do
// backend (sem o nome do produto) e o número OFF-NNNN.
function fromLegacyPending(entry: unknown): LocalSaleBody | null {
  const { number, body } = (entry ?? {}) as {
    number?: unknown;
    body?: {
      id?: unknown;
      items?: unknown;
      paymentMethod?: unknown;
      receivedAmount?: unknown;
      discount?: unknown;
      soldAt?: unknown;
    };
  };
  if (typeof number !== 'string' || typeof body?.id !== 'string') return null;
  if (!Array.isArray(body.items) || body.items.length === 0) return null;
  return {
    id: body.id,
    number,
    items: body.items as LocalSaleBody['items'],
    paymentMethod: isPaymentMethod(body.paymentMethod)
      ? body.paymentMethod
      : 'cash',
    ...(typeof body.receivedAmount === 'number'
      ? { receivedAmount: body.receivedAmount }
      : {}),
    ...(typeof body.discount === 'number' && body.discount > 0
      ? { discount: body.discount }
      : {}),
    soldAt: isValidDate(body.soldAt)
      ? new Date(body.soldAt).toISOString()
      : new Date().toISOString(),
  };
}

// Venda que a versão anterior guardou inteira no navegador (a API local não
// respondeu): a RegisteredSale de então, com os produtos da sacola.
function fromLegacyBrowserSale(entry: unknown): LocalSaleBody | null {
  const sale = (entry ?? {}) as {
    id?: unknown;
    number?: unknown;
    lines?: Array<{
      product?: { id?: unknown; name?: unknown; priceInCents?: unknown };
      quantity?: unknown;
    }>;
    paymentMethod?: unknown;
    receivedInCents?: unknown;
    discountInCents?: unknown;
    createdAt?: unknown;
    operatorName?: unknown;
  };
  if (typeof sale.id !== 'string' || typeof sale.number !== 'string') {
    return null;
  }
  if (!Array.isArray(sale.lines) || sale.lines.length === 0) return null;
  return {
    id: sale.id,
    number: sale.number,
    items: sale.lines.map((line) => ({
      productId: String(line.product?.id),
      ...(typeof line.product?.name === 'string'
        ? { name: line.product.name }
        : {}),
      quantity: Number(line.quantity),
      unitPrice: Number(line.product?.priceInCents),
    })),
    paymentMethod: isPaymentMethod(sale.paymentMethod)
      ? sale.paymentMethod
      : 'cash',
    ...(typeof sale.receivedInCents === 'number'
      ? { receivedAmount: sale.receivedInCents }
      : {}),
    ...(typeof sale.discountInCents === 'number' && sale.discountInCents > 0
      ? { discount: sale.discountInCents }
      : {}),
    soldAt: isValidDate(sale.createdAt)
      ? new Date(sale.createdAt).toISOString()
      : new Date().toISOString(),
    ...(typeof sale.operatorName === 'string'
      ? { operatorName: sale.operatorName }
      : {}),
  };
}

function readList(key: string): unknown[] | null {
  const stored = readStoredJson<unknown>(key, null);
  return Array.isArray(stored) ? stored : null;
}

/** Junta pelo id, ficando com a primeira de cada; da mais antiga para a mais nova. */
function mergeById(sales: LocalSaleBody[]): LocalSaleBody[] {
  const byId = new Map<string, LocalSaleBody>();
  for (const sale of sales) if (!byId.has(sale.id)) byId.set(sale.id, sale);
  return [...byId.values()].sort(
    (a, b) => new Date(a.soldAt).getTime() - new Date(b.soldAt).getTime(),
  );
}

/**
 * Vendas guardadas no navegador que a API local ainda não recebeu, da mais
 * antiga para a mais nova. As pendentes da versão anterior entram aqui na
 * primeira leitura, sem se perder.
 */
export function readUnsentSales(): LocalSaleBody[] {
  const current = (readList(STORAGE_KEYS.unsentSales) ?? []) as LocalSaleBody[];
  const legacyBrowser = readList(LEGACY_KEYS.browserSales);
  const legacyPending = readList(LEGACY_KEYS.pendingSales);
  if (legacyBrowser === null && legacyPending === null) return current;

  // A versão do navegador vem antes: ela tem o nome dos produtos.
  const merged = mergeById(
    [
      ...current,
      ...(legacyBrowser ?? []).map(fromLegacyBrowserSale),
      ...(legacyPending ?? []).map(fromLegacyPending),
    ].filter((sale): sale is LocalSaleBody => sale !== null),
  );
  // Só apaga as chaves antigas depois de guardar a fila nova.
  if (writeStoredJson(STORAGE_KEYS.unsentSales, merged)) {
    Object.values(LEGACY_KEYS).forEach(removeStored);
  }
  return merged;
}

function keepInBrowser(body: LocalSaleBody): boolean {
  return writeStoredJson(STORAGE_KEYS.unsentSales, [
    ...readUnsentSales(),
    body,
  ]);
}

export class SaleNotSavedError extends Error {
  constructor() {
    super(
      'A API local não respondeu e o navegador não deixou guardar a venda.',
    );
    this.name = 'SaleNotSavedError';
  }
}

/**
 * Grava a venda completa na pdv-local-api (POST /sales), que tenta mandá-la
 * ao backend na hora e devolve se ela já foi (`synced`) e os avisos de
 * estoque. Sem a API local, a venda fica no navegador com o mesmo id e vai
 * para ela quando ela voltar (flushUnsentSales). Só falha quando nem a API
 * local nem o navegador guardaram.
 */
export async function registerSale(draft: SaleDraft): Promise<RegisteredSale> {
  const id = createSaleId();
  const number = takeNextSaleNumber();
  const soldAt = new Date().toISOString();
  const body = toLocalSaleBody(id, number, draft, soldAt);
  const base = { ...draft, id, number, createdAt: soldAt };

  const result = await postSale(body);
  if (result.status === 'saved') {
    return {
      ...base,
      synced: result.sale?.synced === true,
      savedOnlyInBrowser: false,
      stockWarnings: readStockWarnings(result.sale),
    };
  }

  if (!keepInBrowser(body)) throw new SaleNotSavedError();
  return {
    ...base,
    synced: false,
    savedOnlyInBrowser: true,
    stockWarnings: [],
  };
}

export type FlushResult = {
  /** Vendas que a API local recebeu agora. */
  saved: number;
  /** Vendas que continuam no navegador porque a API local não respondeu. */
  keptInBrowser: number;
  /** Vendas que a API local recusou (continuam no navegador). */
  refused: Array<{ number: string; reason: string }>;
  localApiAvailable: boolean;
};

/**
 * Passa para a API local as vendas que ficaram no navegador, com o mesmo id
 * (ela não duplica). Se ela não responder, para na primeira: as outras
 * também não iam passar.
 */
export async function flushUnsentSales(): Promise<FlushResult> {
  const unsent = readUnsentSales();
  const savedIds = new Set<string>();
  const result: FlushResult = {
    saved: 0,
    keptInBrowser: 0,
    refused: [],
    localApiAvailable: true,
  };

  for (const [index, body] of unsent.entries()) {
    const posted = await postSale(body);
    if (posted.status === 'noResponse') {
      result.localApiAvailable = false;
      result.keptInBrowser = unsent.length - index;
      break;
    }
    if (posted.status === 'refused') {
      result.refused.push({ number: body.number, reason: posted.reason });
      continue;
    }
    savedIds.add(body.id);
  }

  if (savedIds.size > 0) {
    // Lê de novo: uma venda pode ter entrado na fila durante o envio.
    writeStoredJson(
      STORAGE_KEYS.unsentSales,
      readUnsentSales().filter((sale) => !savedIds.has(sale.id)),
    );
  }
  result.saved = savedIds.size;
  return result;
}

export type PendingStatus = {
  /** "N pendente": as do navegador mais as da API local ainda não enviadas. */
  count: number;
  localApiAvailable: boolean;
};

/** GET /sales?synced=false da API local, mais as que ficaram no navegador. */
export async function readPendingStatus(): Promise<PendingStatus> {
  const inBrowser = readUnsentSales().length;
  try {
    const response = await requestLocalApi('/sales?synced=false');
    const sales = await readJson<unknown>(response);
    return {
      count: inBrowser + (Array.isArray(sales) ? sales.length : 0),
      localApiAvailable: true,
    };
  } catch {
    return { count: inBrowser, localApiAvailable: false };
  }
}

/**
 * "Reenviar pendentes": passa as vendas do navegador para a API local e pede
 * a ela que mande agora todas as pendentes ao backend (POST /sales/sync),
 * inclusive as recusadas antes.
 */
export async function resendPendingSales(): Promise<ResendSummary> {
  const flushed = await flushUnsentSales();
  const summary: ResendSummary = {
    sent: 0,
    notSent: 0,
    refused: [...flushed.refused],
    withExampleProducts: [],
    stockWarnings: [],
    keptInBrowser: flushed.keptInBrowser,
    localApiDown: !flushed.localApiAvailable,
  };
  if (summary.localApiDown) return summary;

  try {
    const response = await requestLocalApi('/sales/sync', { method: 'POST' });
    const synced = await readJson<LocalSyncSummary>(response);
    summary.sent = synced?.sent ?? 0;
    summary.notSent = synced?.notSent ?? 0;
    summary.refused.push(...(synced?.refused ?? []));
    summary.withExampleProducts = synced?.localOnly ?? [];
    summary.stockWarnings = readStockWarnings(synced);
  } catch {
    summary.localApiDown = true;
  }
  return summary;
}
