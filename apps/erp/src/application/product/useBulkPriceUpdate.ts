import { useState } from 'react';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import { updateProduct } from '../../infrastructure/api/productApi.js';
import { isNetworkError } from './productSaveError.js';

/** Um produto do reajuste, com o preço novo em centavos. */
export interface PriceChange {
  productId: string;
  productName: string;
  /** O preço base (o do cartão) novo; o preço Pix acompanha pelo desconto. */
  basePrice: number;
}

export interface FailedPriceChange {
  change: PriceChange;
  /** O motivo, curto, para a lista de falhas: "produto excluído". */
  reason: string;
}

export interface BulkPriceResult {
  saved: PriceChange[];
  failed: FailedPriceChange[];
}

interface UseBulkPriceUpdateResult {
  apply: (changes: readonly PriceChange[]) => Promise<BulkPriceResult>;
  saving: boolean;
  /** Quantos já foram enviados, para o "Salvando 3 de 10...". */
  done: number;
}

function describeFailure(error: unknown): string {
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) return 'produto excluído';
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return 'o servidor recusou o preço';
  }
  if (isNetworkError(error)) return 'sem conexão com o servidor';
  return 'erro no servidor';
}

// Reajuste em Lote. O backend ainda não tem rota de lote, então cada preço
// vai pelo PATCH /api/v1/products/:id que a edição já usa, só com o
// basePrice (o desconto do Pix de cada produto continua o mesmo). Um de cada vez: o backend não recebe dezenas de envios de
// uma vez, e uma falha no meio não impede os outros. Quando existir o
// PATCH /api/v1/products/prices (opcional, ver README), basta trocar o laço
// por uma chamada.
export function useBulkPriceUpdate(): UseBulkPriceUpdateResult {
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(0);

  const apply = async (
    changes: readonly PriceChange[],
  ): Promise<BulkPriceResult> => {
    setSaving(true);
    setDone(0);
    const result: BulkPriceResult = { saved: [], failed: [] };
    try {
      for (const change of changes) {
        try {
          await updateProduct(change.productId, {
            basePrice: change.basePrice,
          });
          result.saved.push(change);
        } catch (err) {
          result.failed.push({ change, reason: describeFailure(err) });
        }
        setDone((count) => count + 1);
      }
      return result;
    } finally {
      setSaving(false);
    }
  };

  return { apply, saving, done };
}
