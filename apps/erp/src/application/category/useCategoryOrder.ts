import { useCallback, useEffect, useState } from 'react';
import {
  getPositionChanges,
  hasSameOrder,
  moveCategory,
  type PositionedCategory,
  sortByDisplayOrder,
} from '../../domain/category/categoryOrder.js';
import {
  fetchPositionedCategories,
  updateCategoryPosition,
} from '../../infrastructure/api/categoryApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';

export type SaveOrderResult =
  | { status: 'saved'; count: number }
  | { status: 'unchanged' }
  | { status: 'error'; message: string };

interface UseCategoryOrderResult {
  /** A lista na ordem da tela, com as mudanças ainda não salvas. */
  categories: PositionedCategory[];
  loading: boolean;
  loadError: string | null;
  reload: () => void;
  /** Se a ordem da tela é diferente da salva. */
  dirty: boolean;
  saving: boolean;
  move: (index: number, offset: -1 | 1) => void;
  discard: () => void;
  save: () => Promise<SaveOrderResult>;
}

function describeSaveError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  return 'Não foi possível salvar a nova ordem. A lista voltou para a ordem salva; tente de novo.';
}

// Ordem das categorias no catálogo (#218), pelo PATCH { position } da #159.
// A tela mexe numa cópia; salvar manda só as posições que mudaram.
export function useCategoryOrder(): UseCategoryOrderResult {
  const [saved, setSaved] = useState<PositionedCategory[]>([]);
  const [categories, setCategories] = useState<PositionedCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A ordem que veio da API (ou acabou de ser salva) vira a salva e a da tela.
  const applySaved = useCallback((list: PositionedCategory[]) => {
    const ordered = sortByDisplayOrder(list);
    setSaved(ordered);
    setCategories(ordered);
  }, []);

  const load = useCallback(() => {
    fetchPositionedCategories()
      .then(applySaved)
      .catch(() => setLoadError('Não foi possível carregar as categorias.'))
      .finally(() => setLoading(false));
  }, [applySaved]);

  useEffect(() => {
    load();
  }, [load]);

  const reload = () => {
    setLoading(true);
    setLoadError(null);
    load();
  };

  const move = (index: number, offset: -1 | 1) => {
    setCategories((current) => moveCategory(current, index, offset));
  };

  const discard = () => setCategories(saved);

  const save = async (): Promise<SaveOrderResult> => {
    const changes = getPositionChanges(categories);
    if (changes.length === 0) {
      setSaved(categories);
      return { status: 'unchanged' };
    }

    setSaving(true);
    try {
      await Promise.all(
        changes.map(({ id, position }) => updateCategoryPosition(id, position)),
      );
      const positions = new Map(
        changes.map(({ id, position }) => [id, position]),
      );
      applySaved(
        categories.map((category) =>
          positions.has(category.id)
            ? { ...category, position: positions.get(category.id)! }
            : category,
        ),
      );
      return { status: 'saved', count: changes.length };
    } catch (error) {
      // Parte dos PATCH pode ter passado: a ordem salva de verdade é a da
      // API. Sem ela (sem conexão), volta para a última ordem salva aqui.
      const fresh = await fetchPositionedCategories().catch(() => null);
      if (fresh) applySaved(fresh);
      else setCategories(saved);
      return { status: 'error', message: describeSaveError(error) };
    } finally {
      setSaving(false);
    }
  };

  return {
    categories,
    loading,
    loadError,
    reload,
    dirty: !hasSameOrder(categories, saved),
    saving,
    move,
    discard,
    save,
  };
}
