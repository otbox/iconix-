import { useState } from 'react';
import type { CreateProductPayload } from '../../domain/product/product.types.js';
import { createProduct } from '../../infrastructure/api/productApi.js';
import { describeProductSaveError } from './productSaveError.js';

interface UseCreateProductResult {
  create: (payload: CreateProductPayload) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}

export function useCreateProduct(): UseCreateProductResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (payload: CreateProductPayload): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await createProduct(payload);
      return true;
    } catch (err) {
      setError(
        describeProductSaveError(
          err,
          'Erro ao cadastrar produto. Verifique os dados e tente novamente.',
          payload.category,
        ),
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}
