import { useState } from 'react';
import { deleteProduct } from '../../infrastructure/api/productApi.js';

interface UseDeleteProductResult {
  remove: (id: string) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}

export function useDeleteProduct(): UseDeleteProductResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `remove` porque `delete` é palavra reservada e não pode ser desestruturado.
  const remove = async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await deleteProduct(id);
      return true;
    } catch {
      setError('Não foi possível excluir o produto. Tente novamente.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { remove, loading, error };
}
