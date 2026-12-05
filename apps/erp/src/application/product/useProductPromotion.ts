import { useState } from 'react';
import type {
  Product,
  ProductPromotion,
  PromotionPayload,
} from '../../domain/product/product.types.js';
import {
  PROMOTION_PERIOD_MESSAGE,
  type PromotionField,
} from '../../domain/product/promotion.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  endProductPromotion,
  setProductPromotion,
} from '../../infrastructure/api/productApi.js';
import { isNetworkError, NETWORK_ERROR_MESSAGE } from './productSaveError.js';

/** O que deu errado: num campo (o 400 do backend) ou no bloco todo. */
export interface PromotionFailure {
  field: PromotionField | null;
  message: string;
}

interface UseProductPromotionResult {
  /** A promoção gravada, atualizada a cada envio; null sem promoção. */
  promotion: ProductPromotion | null;
  saving: boolean;
  ending: boolean;
  failure: PromotionFailure | null;
  /** true quando a promoção foi gravada. */
  save: (promotion: PromotionPayload) => Promise<boolean>;
  /** true quando a promoção foi encerrada. */
  end: () => Promise<boolean>;
  clearFailure: () => void;
}

const PRODUCT_GONE_MESSAGE =
  'Este produto foi excluído. Feche o formulário: a lista será atualizada.';

// O 400 da promoção traz a mensagem do backend, a mesma do formulário (ver
// domain/product/promotion.ts): ela vai para o campo que a causou.
function describeFailure(error: unknown, fallback: string): PromotionFailure {
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    const field: PromotionField =
      error.message === PROMOTION_PERIOD_MESSAGE ? 'endsOn' : 'value';
    return { field, message: error.message };
  }
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return { field: null, message: PRODUCT_GONE_MESSAGE };
  }
  if (isNetworkError(error)) {
    return { field: null, message: NETWORK_ERROR_MESSAGE };
  }
  return { field: null, message: fallback };
}

// Promoção do produto em edição (#244). Como as fotos adicionais, ela vai
// para o servidor na hora, sem esperar o "Salvar alterações": `onChange`
// avisa quem precisa recarregar a lista de produtos.
export function useProductPromotion(
  product: Product,
  onChange?: () => void,
): UseProductPromotionResult {
  const [promotion, setPromotion] = useState<ProductPromotion | null>(
    product.promotion ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState(false);
  const [failure, setFailure] = useState<PromotionFailure | null>(null);

  async function save(payload: PromotionPayload): Promise<boolean> {
    setFailure(null);
    setSaving(true);
    try {
      const updated = await setProductPromotion(product.id, payload);
      setPromotion(updated.promotion ?? null);
      onChange?.();
      return true;
    } catch (error) {
      setFailure(
        describeFailure(
          error,
          'Não foi possível salvar a promoção. Tente novamente.',
        ),
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function end(): Promise<boolean> {
    setFailure(null);
    setEnding(true);
    try {
      const updated = await endProductPromotion(product.id);
      setPromotion(updated.promotion ?? null);
      onChange?.();
      return true;
    } catch (error) {
      setFailure(
        describeFailure(
          error,
          'Não foi possível encerrar a promoção. Tente novamente.',
        ),
      );
      return false;
    } finally {
      setEnding(false);
    }
  }

  return {
    promotion,
    saving,
    ending,
    failure,
    save,
    end,
    clearFailure: () => setFailure(null),
  };
}
