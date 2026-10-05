import { useState } from 'react';
import type { UpdateProductPayload } from '../../domain/product/product.types.js';
import { updateProduct } from '../../infrastructure/api/productApi.js';

interface UseUpdateProductResult {
  update: (id: string, payload: UpdateProductPayload) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}

export function useUpdateProduct(): UseUpdateProductResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = async (
    id: string,
    payload: UpdateProductPayload,
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await updateProduct(id, payload);
      return true;
    } catch {
      setError(
        'Erro ao atualizar produto. Verifique os dados e tente novamente.',
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { update, loading, error };
}
