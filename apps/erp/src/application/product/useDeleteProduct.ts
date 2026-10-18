import { useState } from 'react';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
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
    } catch (err) {
      // 404: o produto já foi apagado (em outro aparelho, por exemplo). O
      // objetivo foi cumprido; tratar como sucesso fecha a caixa e recarrega a
      // lista, em vez de prender a pessoa num erro que se repete a cada tentativa.
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) return true;
      setError('Não foi possível excluir o produto. Tente novamente.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { remove, loading, error };
}
