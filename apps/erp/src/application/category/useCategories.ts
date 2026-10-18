import { useCallback, useEffect, useState } from 'react';
import {
  cleanCategoryName,
  findSimilarCategory,
} from '../../domain/category/categoryName.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  createCategory,
  fetchCategories,
} from '../../infrastructure/api/categoryApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type CreateCategoryResult =
  | { status: 'created'; name: string }
  // O nome é o de uma categoria que já existe, escrito de outro jeito.
  | { status: 'duplicate'; existing: string }
  | { status: 'error'; message: string };

interface UseCategoriesResult {
  categories: string[];
  loading: boolean;
  error: string | null;
  reload: () => void;
  create: (name: string) => Promise<CreateCategoryResult>;
  saving: boolean;
}

// A ordem do backend não é definida: em ordem alfabética, a pessoa acha a
// categoria rolando a lista.
function sortCategories(categories: string[]): string[] {
  return [...categories].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function describeCreateError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return 'O servidor não aceitou esse nome de categoria. Confira o nome e tente novamente.';
  }
  return 'Não foi possível criar a categoria. Tente novamente.';
}

export function useCategories(): UseCategoriesResult {
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // O estado só muda quando a resposta chega; a primeira carga já começa
  // com loading ligado.
  const load = useCallback(() => {
    fetchCategories()
      .then((list) => setCategories(sortCategories(list)))
      .catch(() => setError('Não foi possível carregar as categorias.'))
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

  const create = async (rawName: string): Promise<CreateCategoryResult> => {
    const name = cleanCategoryName(rawName);
    if (!name) {
      return { status: 'error', message: 'Informe o nome da categoria' };
    }
    // "Tenis" quando já existe "Tênis" vira aviso antes de qualquer envio.
    const existing = findSimilarCategory(name, categories);
    if (existing) return { status: 'duplicate', existing };

    setSaving(true);
    try {
      const created = await createCategory(name);
      setCategories((prev) => sortCategories([...prev, created]));
      return { status: 'created', name: created };
    } catch (err) {
      // O backend da #92 recusa o nome repetido (409): outra pessoa pode tê-lo
      // criado depois que a lista carregou. A lista nova traz a existente.
      if (hasBackendStatus(err, HTTP_STATUS.CONFLICT)) {
        const fresh = await fetchCategories().catch(() => categories);
        setCategories(sortCategories(fresh));
        const similar = findSimilarCategory(name, fresh);
        if (similar) return { status: 'duplicate', existing: similar };
        return {
          status: 'error',
          message: 'Já existe uma categoria com esse nome.',
        };
      }
      return { status: 'error', message: describeCreateError(err) };
    } finally {
      setSaving(false);
    }
  };

  return { categories, loading, error, reload, create, saving };
}
