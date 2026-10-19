import { centsToReais } from '../../domain/money/money.js';
import { lineTotalInCents, type CartLine } from '../../domain/sale/cart.js';
import {
  formatSaleNumber,
  type RegisteredSale,
  type SaleDraft,
} from '../../domain/sale/sale.types.js';
import { readStoredJson, writeStoredJson } from '../browser/browserStorage.js';
import {
  queuePendingSale,
  sendSaleToBackend,
  toBackendSaleBody,
} from './backendSalesApi.js';
import { requestLocalApi } from './localApi.js';

// Venda como a pdv-local-api devolve (apps/pdv-local-api/src/sales/sale.entity.ts).
type LocalApiSale = {
  id: string;
  items: string;
  total: number;
  synced: boolean;
  createdAt: string;
};

// O que vai, em JSON, no campo `items` da venda.
type SaleItemPayload = {
  productId: string;
  // O código do produto. A chave continua `sku` para o JSON das vendas que
  // já estão guardadas na pdv-local-api não mudar de formato.
  sku: string;
  barcode: string | null;
  name: string;
  quantity: number;
  unitPriceInCents: number;
  totalInCents: number;
};

// PROVISÓRIO até a venda da pdv-local-api guardar estes campos (number,
// paymentMethod, receivedAmount, changeAmount, discount e operatorId). Até
// lá, eles ficam no terminal (navegador), pelo id da venda na API local.
type SaleExtras = Pick<
  RegisteredSale,
  | 'number'
  | 'paymentMethod'
  | 'receivedInCents'
  | 'changeInCents'
  | 'discountInCents'
  | 'subtotalInCents'
  | 'operatorName'
> & {
  /** id da venda no terminal e no backend principal (RegisteredSale.id). */
  saleId: string;
};

const STORAGE_KEYS = {
  saleSequence: 'pdv.saleSequence',
  saleExtras: 'pdv.saleExtras',
  browserSales: 'pdv.browserSales',
} as const;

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

function toItemsPayload(lines: CartLine[]): SaleItemPayload[] {
  return lines.map((line) => ({
    productId: line.product.id,
    sku: line.product.code,
    barcode: line.product.barcode,
    name: line.product.name,
    quantity: line.quantity,
    unitPriceInCents: line.product.priceInCents,
    totalInCents: lineTotalInCents(line),
  }));
}

function toExtras(sale: RegisteredSale): SaleExtras {
  return {
    saleId: sale.id,
    number: sale.number,
    paymentMethod: sale.paymentMethod,
    receivedInCents: sale.receivedInCents,
    changeInCents: sale.changeInCents,
    discountInCents: sale.discountInCents,
    subtotalInCents: sale.subtotalInCents,
    operatorName: sale.operatorName,
  };
}

function rememberExtras(localApiId: string, sale: RegisteredSale) {
  const extras = readStoredJson<Record<string, SaleExtras>>(
    STORAGE_KEYS.saleExtras,
    {},
  );
  // Se o navegador não deixar guardar, a venda continua gravada na API local;
  // só os campos extras se perdem.
  writeStoredJson(STORAGE_KEYS.saleExtras, {
    ...extras,
    [localApiId]: toExtras(sale),
  });
}

/** Vendas que ficaram só no navegador porque a API local não respondeu. */
export function readBrowserOnlySales(): RegisteredSale[] {
  const sales = readStoredJson<unknown>(STORAGE_KEYS.browserSales, []);
  return Array.isArray(sales) ? (sales as RegisteredSale[]) : [];
}

// O id da venda é gerado no terminal, para o backend reconhecer o reenvio.
// Fora de contexto seguro (http por IP na rede), o navegador não tem
// randomUUID: o id sai no mesmo formato (UUID v4) pelo getRandomValues.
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

export class SaleNotSavedError extends Error {
  constructor() {
    super(
      'A API local e o sistema central não responderam e o navegador não deixou guardar a venda.',
    );
    this.name = 'SaleNotSavedError';
  }
}

// Data da venda como a API local devolveu; sem ela (ou inválida), a do terminal.
function toIsoDate(value: string | undefined, fallback: string): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : fallback;
}

async function readSavedSale(response: Response): Promise<LocalApiSale | null> {
  try {
    return (await response.json()) as LocalApiSale;
  } catch {
    return null;
  }
}

async function saveOnLocalApi(
  draft: SaleDraft,
): Promise<Partial<LocalApiSale> | null> {
  const body = {
    items: JSON.stringify(toItemsPayload(draft.lines)),
    total: centsToReais(draft.totalInCents),
  };
  const response = await requestLocalApi('/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!response) return null;
  // Gravou, mesmo que a resposta não venha legível.
  return (await readSavedSale(response)) ?? {};
}

/**
 * Registra a venda em dois lugares, ao mesmo tempo:
 *
 * - na pdv-local-api (POST /sales), como antes. O corpo segue o CreateSaleDto
 *   de hoje: `items` é texto (JSON) e `total` é em reais, porque a coluna é
 *   `real`. Se ela não responder (ou recusar), a venda inteira fica no
 *   navegador e volta com `savedOnlyInBrowser`, para a tela avisar;
 * - no backend principal (POST /api/v1/sales), com o id gerado aqui. Se ele
 *   não aceitar (fora do ar, sem internet ou produto de exemplo), a venda
 *   fica pendente no terminal até o "Reenviar pendentes".
 *
 * Só falha quando nenhum dos três (API local, backend e navegador) guardou.
 */
export async function registerSale(draft: SaleDraft): Promise<RegisteredSale> {
  const id = createSaleId();
  const number = takeNextSaleNumber();
  const soldAt = new Date().toISOString();
  const backendBody = toBackendSaleBody(id, draft, soldAt);

  const [savedLocally, sent] = await Promise.all([
    saveOnLocalApi(draft),
    sendSaleToBackend(backendBody),
  ]);
  const synced = sent.status === 'sent';
  const sale: RegisteredSale = {
    ...draft,
    id,
    number,
    createdAt: toIsoDate(savedLocally?.createdAt, soldAt),
    synced,
    savedOnlyInBrowser: savedLocally === null,
    stockWarnings: sent.status === 'sent' ? sent.stockWarnings : [],
  };

  if (savedLocally) {
    if (savedLocally.id) rememberExtras(savedLocally.id, sale);
  } else {
    const keptInBrowser = writeStoredJson(STORAGE_KEYS.browserSales, [
      ...readBrowserOnlySales(),
      sale,
    ]);
    if (!keptInBrowser && !synced) throw new SaleNotSavedError();
  }

  // Se nem a fila couber no navegador, a venda continua na API local (ou no
  // navegador); só não entra no "Reenviar pendentes".
  if (!synced) queuePendingSale({ number, body: backendBody });
  return sale;
}

/** A API local responde (GET /sales)? Sem ela, o topo avisa. */
export function isLocalApiAvailable(): Promise<boolean> {
  return requestLocalApi('/sales').then(
    () => true,
    () => false,
  );
}
