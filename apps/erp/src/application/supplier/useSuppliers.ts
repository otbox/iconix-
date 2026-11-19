import { useCallback, useEffect, useState } from 'react';
import type {
  Supplier,
  SupplierInput,
} from '../../domain/supplier/supplier.types.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  createSupplier,
  fetchSuppliers,
  updateSupplier,
} from '../../infrastructure/api/supplierApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type SaveSupplierResult =
  | { status: 'saved'; supplier: Supplier }
  | { status: 'error'; message: string };

interface UseSuppliersResult {
  suppliers: Supplier[];
  loading: boolean;
  error: string | null;
  reload: () => void;
  /** Cadastra (sem id) ou altera (com id) o fornecedor. */
  save: (input: SupplierInput, id?: string) => Promise<SaveSupplierResult>;
  saving: boolean;
}

function sortByName(suppliers: Supplier[]): Supplier[] {
  return [...suppliers].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function describeSaveError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  // A mensagem do backend já diz o campo: "name não pode ficar vazio.".
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return `O servidor recusou o fornecedor: ${error.message}`;
  }
  if (hasBackendStatus(error, HTTP_STATUS.NOT_FOUND)) {
    return 'Este fornecedor não está mais cadastrado. Atualize a lista.';
  }
  return 'Não foi possível salvar o fornecedor. Tente novamente.';
}

// Lista de fornecedores: a gestão (SuppliersDialog) e o campo do produto.
export function useSuppliers(): UseSuppliersResult {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // O estado só muda quando a resposta chega; a primeira carga já começa
  // com loading ligado.
  const load = useCallback(() => {
    fetchSuppliers()
      .then((list) => setSuppliers(sortByName(list)))
      .catch(() => setError('Não foi possível carregar os fornecedores.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reload = () => {
    setLoading(true);
    setError(null);
    load();
  };

  const save = async (
    input: SupplierInput,
    id?: string,
  ): Promise<SaveSupplierResult> => {
    setSaving(true);
    try {
      const supplier = id
        ? await updateSupplier(id, input)
        : await createSupplier(input);
      setSuppliers((prev) =>
        sortByName([
          ...prev.filter((item) => item.id !== supplier.id),
          supplier,
        ]),
      );
      return { status: 'saved', supplier };
    } catch (err) {
      return { status: 'error', message: describeSaveError(err) };
    } finally {
      setSaving(false);
    }
  };

  return { suppliers, loading, error, reload, save, saving };
}
