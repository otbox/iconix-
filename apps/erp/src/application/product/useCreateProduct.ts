import { useState } from 'react';
import type { CreateProductPayload } from '../../domain/product/product.types.js';
import { createProduct } from '../../infrastructure/api/productApi.js';
import {
  describeProductSaveError,
  findRejectedFields,
  isBarcodeTaken,
  type ProductSaveResult,
} from './productSaveError.js';

interface UseCreateProductResult {
  create: (payload: CreateProductPayload) => Promise<ProductSaveResult>;
  loading: boolean;
  error: string | null;
}

export function useCreateProduct(): UseCreateProductResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (
    payload: CreateProductPayload,
  ): Promise<ProductSaveResult> => {
    setLoading(true);
    setError(null);
    try {
      await createProduct(payload);
      return 'saved';
    } catch (err) {
      // O código de barras repetido é avisado no próprio campo, por quem
      // usa o hook: aqui não vira erro geral do formulário.
      if (isBarcodeTaken(err)) return 'barcode-taken';
      // Um campo de texto livre recusado (FIELD_REJECTABLE) também.
      const rejectedFields = findRejectedFields(err);
      if (rejectedFields) return { rejectedFields };
      setError(
        describeProductSaveError(
          err,
          'Erro ao cadastrar produto. Verifique os dados e tente novamente.',
          payload.category,
        ),
      );
      return 'failed';
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}
