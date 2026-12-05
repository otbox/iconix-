import { useRef, useState } from 'react';
import type { Product } from '../../domain/product/product.types.js';
import {
  addScannedProduct,
  buildEntryBatch,
  countEntryUnits,
  removeEntryLine,
  setEntryQuantity,
  type StockEntryLine,
} from '../../domain/stock/stockEntry.js';
import type { StockItem } from '../../domain/stock/stock.types.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import { fetchProductByCode } from '../../infrastructure/api/productApi.js';
import { registerStockEntryBatch } from '../../infrastructure/api/stockApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type ScanResult =
  | { status: 'added'; product: StockEntryLine['product'] }
  | { status: 'not-found'; code: string }
  | { status: 'error'; message: string };

export type ConfirmEntryResult =
  | { status: 'saved'; items: StockItem[]; units: number }
  | { status: 'invalid' }
  | { status: 'error'; message: string };

export const INVALID_ENTRY_QUANTITY_MESSAGE =
  'Informe a quantidade de cada produto, um número inteiro a partir de 1.';

function describeConfirmError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  // O backend diz quais produtos não existem mais; nada foi gravado.
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return `Nada foi gravado: ${error.message}`;
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return 'O servidor recusou a entrada. Confira as quantidades e tente novamente.';
  }
  return 'Não foi possível registrar a entrada. Tente novamente.';
}

/**
 * Estado do "Modo entrada" (#300): as linhas lidas, a busca de cada código
 * no backend (GET /api/v1/products/by-code/:code, #308) e a confirmação,
 * que grava tudo numa transação (POST /api/v1/stock/movements/batch).
 */
export function useStockEntry(date: string) {
  const [lines, setLines] = useState<StockEntryLine[]>([]);
  const [saving, setSaving] = useState(false);
  // Um código já lido não volta ao backend: a segunda leitura é imediata.
  const knownCodes = useRef(new Map<string, StockEntryLine['product']>());

  function addProduct(
    product: Pick<Product, 'id' | 'name' | 'code' | 'barcode'>,
  ) {
    const entryProduct = {
      id: product.id,
      name: product.name,
      code: product.code,
      barcode: product.barcode,
    };
    setLines((prev) => addScannedProduct(prev, entryProduct));
    return entryProduct;
  }

  async function scan(rawCode: string): Promise<ScanResult> {
    const code = rawCode.trim();
    if (!code) return { status: 'error', message: 'Leia ou digite um código.' };
    const known = knownCodes.current.get(code);
    if (known) return { status: 'added', product: addProduct(known) };
    try {
      const product = addProduct(await fetchProductByCode(code));
      knownCodes.current.set(code, product);
      return { status: 'added', product };
    } catch (err) {
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) {
        return { status: 'not-found', code };
      }
      return {
        status: 'error',
        message: isNetworkError(err)
          ? NETWORK_ERROR_MESSAGE
          : 'Não foi possível buscar o código. Tente novamente.',
      };
    }
  }

  async function confirm(): Promise<ConfirmEntryResult> {
    const batch = buildEntryBatch(lines, date);
    if (!batch) return { status: 'invalid' };
    setSaving(true);
    try {
      const items = await registerStockEntryBatch(batch);
      const units = countEntryUnits(lines);
      setLines([]);
      return { status: 'saved', items, units };
    } catch (err) {
      return { status: 'error', message: describeConfirmError(err) };
    } finally {
      setSaving(false);
    }
  }

  return {
    lines,
    units: countEntryUnits(lines),
    scan,
    confirm,
    saving,
    setQuantity: (productId: string, text: string) =>
      setLines((prev) => setEntryQuantity(prev, productId, text)),
    remove: (productId: string) =>
      setLines((prev) => removeEntryLine(prev, productId)),
    clear: () => setLines([]),
  };
}

export type StockEntryState = ReturnType<typeof useStockEntry>;
