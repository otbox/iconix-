import { centsToReais } from '../../domain/money/money.js';
import { lineTotalInCents, type CartLine } from '../../domain/sale/cart.js';
import {
  formatSaleNumber,
  type RegisteredSale,
  type SaleDraft,
} from '../../domain/sale/sale.types.js';
import { readStoredJson, writeStoredJson } from '../browser/browserStorage.js';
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
  sku: string;
  barcode: string | null;
  name: string;
  quantity: number;
  unitPriceInCents: number;
  totalInCents: number;
};

// PROVISÓRIO até a venda da pdv-local-api guardar estes campos (number,
// paymentMethod, receivedAmount, changeAmount, discount e operatorId). Até
// lá, eles ficam no terminal (navegador), pelo id da venda.
type SaleExtras = Pick<
  RegisteredSale,
  | 'number'
  | 'paymentMethod'
  | 'receivedInCents'
  | 'changeInCents'
  | 'discountInCents'
  | 'subtotalInCents'
  | 'operatorName'
>;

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
    sku: line.product.sku,
    barcode: line.product.barcode,
    name: line.product.name,
    quantity: line.quantity,
    unitPriceInCents: line.product.priceInCents,
    totalInCents: lineTotalInCents(line),
  }));
}

function toExtras(sale: RegisteredSale): SaleExtras {
  return {
    number: sale.number,
    paymentMethod: sale.paymentMethod,
    receivedInCents: sale.receivedInCents,
    changeInCents: sale.changeInCents,
    discountInCents: sale.discountInCents,
    subtotalInCents: sale.subtotalInCents,
    operatorName: sale.operatorName,
  };
}

function rememberExtras(sale: RegisteredSale) {
  const extras = readStoredJson<Record<string, SaleExtras>>(
    STORAGE_KEYS.saleExtras,
    {},
  );
  // Se o navegador não deixar guardar, a venda continua gravada na API local;
  // só os campos extras se perdem.
  writeStoredJson(STORAGE_KEYS.saleExtras, {
    ...extras,
    [sale.id]: toExtras(sale),
  });
}

/** Vendas que ficaram só no navegador porque a API local não respondeu. */
export function readBrowserOnlySales(): RegisteredSale[] {
  const sales = readStoredJson<unknown>(STORAGE_KEYS.browserSales, []);
  return Array.isArray(sales) ? (sales as RegisteredSale[]) : [];
}

function createLocalId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class SaleNotSavedError extends Error {
  constructor() {
    super(
      'A API local não respondeu e o navegador não deixou guardar a venda.',
    );
    this.name = 'SaleNotSavedError';
  }
}

// Data da venda como a API local devolveu; sem ela (ou inválida), agora.
function toIsoDate(value: string | undefined): string {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

async function readSavedSale(response: Response): Promise<LocalApiSale | null> {
  try {
    return (await response.json()) as LocalApiSale;
  } catch {
    return null;
  }
}

/**
 * Grava a venda na pdv-local-api (POST /sales). O corpo segue o CreateSaleDto
 * de hoje: `items` é texto (JSON) e `total` é em reais, porque a coluna é
 * `real`. Se a API local não responder (ou recusar a venda), a venda inteira
 * fica no navegador e volta com `savedOnlyInBrowser`, para a tela avisar.
 */
export async function registerSale(draft: SaleDraft): Promise<RegisteredSale> {
  const number = takeNextSaleNumber();
  const body = {
    items: JSON.stringify(toItemsPayload(draft.lines)),
    total: centsToReais(draft.totalInCents),
  };

  const response = await requestLocalApi('/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);

  if (response) {
    const saved = await readSavedSale(response);
    const sale: RegisteredSale = {
      ...draft,
      id: saved?.id ?? createLocalId(),
      number,
      createdAt: toIsoDate(saved?.createdAt),
      synced: saved?.synced ?? false,
      savedOnlyInBrowser: false,
    };
    rememberExtras(sale);
    return sale;
  }

  const sale: RegisteredSale = {
    ...draft,
    id: createLocalId(),
    number,
    createdAt: toIsoDate(undefined),
    synced: false,
    savedOnlyInBrowser: true,
  };
  if (
    !writeStoredJson(STORAGE_KEYS.browserSales, [
      ...readBrowserOnlySales(),
      sale,
    ])
  ) {
    throw new SaleNotSavedError();
  }
  return sale;
}

export type PendingSalesStatus = {
  /** Vendas ainda não enviadas ao backend principal ("N pendente"). */
  count: number;
  localApiAvailable: boolean;
};

/**
 * Conta as vendas com `synced` falso na API local (GET /sales) mais as que
 * ficaram só no navegador. Sem a API local, conta só as do navegador.
 */
export async function fetchPendingSalesStatus(): Promise<PendingSalesStatus> {
  const browserOnlyCount = readBrowserOnlySales().length;
  try {
    const response = await requestLocalApi('/sales');
    const sales = (await response.json()) as LocalApiSale[];
    const pendingInApi = Array.isArray(sales)
      ? sales.filter((sale) => !sale.synced).length
      : 0;
    return {
      count: pendingInApi + browserOnlyCount,
      localApiAvailable: true,
    };
  } catch {
    return { count: browserOnlyCount, localApiAvailable: false };
  }
}
