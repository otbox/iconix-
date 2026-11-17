import { useState } from 'react';
import type { UpdateProductPayload } from '../../domain/product/product.types.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import { updateProduct } from '../../infrastructure/api/productApi.js';
import {
  describeProductSaveError,
  findRejectedFields,
  isBarcodeTaken,
  type ProductSaveResult,
} from './productSaveError.js';

interface UseUpdateProductResult {
  update: (
    id: string,
    payload: UpdateProductPayload,
  ) => Promise<ProductSaveResult>;
  loading: boolean;
  error: string | null;
  // O servidor respondeu que o produto não existe mais: quem usa o hook
  // precisa recarregar a lista, onde ele ainda aparece.
  notFound: boolean;
}

export function useUpdateProduct(): UseUpdateProductResult {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const update = async (
    id: string,
    payload: UpdateProductPayload,
  ): Promise<ProductSaveResult> => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      await updateProduct(id, payload);
      return 'saved';
    } catch (err) {
      // O código de barras repetido é avisado no próprio campo.
      if (isBarcodeTaken(err)) return 'barcode-taken';
      // Um campo de texto livre recusado (FIELD_REJECTABLE) também.
      const rejectedFields = findRejectedFields(err);
      if (rejectedFields) return { rejectedFields };
      // O produto pode ter sido excluído enquanto o formulário estava
      // aberto, em outra aba ou por outra pessoa.
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) {
        setNotFound(true);
        setError(
          'Este produto foi excluído. Feche o formulário: a lista será atualizada.',
        );
      } else {
        setError(
          describeProductSaveError(
            err,
            'Erro ao atualizar produto. Verifique os dados e tente novamente.',
            payload.category,
          ),
        );
      }
      return 'failed';
    } finally {
      setLoading(false);
    }
  };

  return { update, loading, error, notFound };
}
