import { useState } from 'react';
import type { UpdateProductPayload } from '../../domain/product/product.types.js';
import { BackendRequestError } from '../../infrastructure/api/backendApi.js';
import { updateProduct } from '../../infrastructure/api/productApi.js';
import { describeProductSaveError } from './productSaveError.js';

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
    } catch (err) {
      setError(
        // O produto pode ter sido excluído enquanto o formulário estava
        // aberto, em outra aba ou por outra pessoa.
        err instanceof BackendRequestError && err.status === 404
          ? 'Este produto não existe mais. Feche o formulário e confira a lista.'
          : describeProductSaveError(
              err,
              'Erro ao atualizar produto. Verifique os dados e tente novamente.',
              payload.category,
            ),
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { update, loading, error };
}
