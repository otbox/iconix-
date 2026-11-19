import { useCallback, useEffect, useState } from 'react';
import type {
  Category,
  Subcategory,
} from '../../domain/category/category.types.js';
import {
  cleanCategoryName,
  findSimilarCategory,
} from '../../domain/category/categoryName.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../infrastructure/api/backendApi.js';
import {
  createCategoryRecord,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  fetchCategoryList,
  renameSubcategory,
} from '../../infrastructure/api/categoryApi.js';
import {
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '../product/productSaveError.js';
import {
  type CreateCategoryResult,
  describeCreateError,
} from './useCategories.js';

export type RemoveCategoryResult =
  | { status: 'removed' }
  // Algum produto ainda usa a categoria; a mensagem do backend diz quantos.
  | { status: 'in-use'; message: string }
  | { status: 'error'; message: string };

export type SaveSubcategoryResult =
  | { status: 'saved'; subcategory: Subcategory }
  // Já existe uma subcategoria com esse nome (outra grafia) nesta categoria.
  | { status: 'duplicate'; existing: string }
  | { status: 'error'; message: string };

interface UseCategoryManagerResult {
  categories: Category[];
  loading: boolean;
  error: string | null;
  reload: () => void;
  create: (name: string) => Promise<CreateCategoryResult>;
  saving: boolean;
  remove: (category: Category) => Promise<RemoveCategoryResult>;
  /** A categoria sendo excluída agora, se houver. */
  removingId: string | null;
  /** Cria (sem subcategory) ou renomeia a subcategoria da categoria. */
  saveSubcategory: (
    category: Category,
    name: string,
    subcategory?: Subcategory,
  ) => Promise<SaveSubcategoryResult>;
  removeSubcategory: (
    category: Category,
    subcategory: Subcategory,
  ) => Promise<RemoveCategoryResult>;
  /** A subcategoria sendo gravada ou excluída agora, ou "new" na criação. */
  busySubcategoryId: string | null;
}

function sortByName(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function sortSubcategories(subcategories: Subcategory[]): Subcategory[] {
  return [...subcategories].sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR'),
  );
}

function describeRemoveError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  return 'Não foi possível excluir a categoria. Tente novamente.';
}

// Como o useCategories, mas com o id de cada categoria, que a exclusão usa.
// O CategoryField continua no useCategories, que só precisa dos nomes.
export function useCategoryManager(): UseCategoryManagerResult {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [busySubcategoryId, setBusySubcategoryId] = useState<string | null>(
    null,
  );

  const load = useCallback(() => {
    fetchCategoryList()
      .then((list) => setCategories(sortByName(list)))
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
    const names = categories.map((category) => category.name);
    const existing = findSimilarCategory(name, names);
    if (existing) return { status: 'duplicate', existing };

    setSaving(true);
    try {
      const created = await createCategoryRecord(name);
      setCategories((prev) => sortByName([...prev, created]));
      return { status: 'created', name: created.name };
    } catch (err) {
      // Outra pessoa pode ter criado o nome depois que a lista carregou.
      if (hasBackendStatus(err, HTTP_STATUS.CONFLICT)) {
        const fresh = await fetchCategoryList().catch(() => categories);
        setCategories(sortByName(fresh));
        const similar = findSimilarCategory(
          name,
          fresh.map((category) => category.name),
        );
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

  const remove = async (category: Category): Promise<RemoveCategoryResult> => {
    setRemovingId(category.id);
    const dropFromList = () =>
      setCategories((prev) => prev.filter((item) => item.id !== category.id));
    try {
      await deleteCategory(category.id);
      dropFromList();
      return { status: 'removed' };
    } catch (err) {
      // Já excluída (em outra aba ou por outra pessoa): o resultado é o mesmo.
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) {
        dropFromList();
        return { status: 'removed' };
      }
      if (hasBackendStatus(err, HTTP_STATUS.CONFLICT)) {
        return { status: 'in-use', message: err.message };
      }
      return { status: 'error', message: describeRemoveError(err) };
    } finally {
      setRemovingId(null);
    }
  };

  // Troca as subcategorias de uma categoria sem recarregar a lista.
  const updateSubcategories = (
    categoryId: string,
    change: (subcategories: Subcategory[]) => Subcategory[],
  ) =>
    setCategories((prev) =>
      prev.map((item) =>
        item.id === categoryId
          ? {
              ...item,
              subcategories: sortSubcategories(change(item.subcategories)),
            }
          : item,
      ),
    );

  const saveSubcategory = async (
    category: Category,
    rawName: string,
    subcategory?: Subcategory,
  ): Promise<SaveSubcategoryResult> => {
    const name = cleanCategoryName(rawName);
    if (!name) {
      return { status: 'error', message: 'Informe o nome da subcategoria' };
    }
    // Mesma regra de grafia do backend, só entre as irmãs da categoria.
    const siblings = category.subcategories
      .filter((item) => item.id !== subcategory?.id)
      .map((item) => item.name);
    const existing = findSimilarCategory(name, siblings);
    if (existing) return { status: 'duplicate', existing };

    setBusySubcategoryId(subcategory?.id ?? 'new');
    try {
      const saved = subcategory
        ? await renameSubcategory(category.id, subcategory.id, name)
        : await createSubcategory(category.id, name);
      updateSubcategories(category.id, (list) => [
        ...list.filter((item) => item.id !== saved.id),
        saved,
      ]);
      return { status: 'saved', subcategory: saved };
    } catch (err) {
      if (hasBackendStatus(err, HTTP_STATUS.CONFLICT)) {
        return { status: 'error', message: err.message };
      }
      if (isNetworkError(err)) {
        return { status: 'error', message: NETWORK_ERROR_MESSAGE };
      }
      return {
        status: 'error',
        message: 'Não foi possível salvar a subcategoria. Tente novamente.',
      };
    } finally {
      setBusySubcategoryId(null);
    }
  };

  const removeSubcategory = async (
    category: Category,
    subcategory: Subcategory,
  ): Promise<RemoveCategoryResult> => {
    setBusySubcategoryId(subcategory.id);
    const dropFromList = () =>
      updateSubcategories(category.id, (list) =>
        list.filter((item) => item.id !== subcategory.id),
      );
    try {
      await deleteSubcategory(category.id, subcategory.id);
      dropFromList();
      return { status: 'removed' };
    } catch (err) {
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) {
        dropFromList();
        return { status: 'removed' };
      }
      if (hasBackendStatus(err, HTTP_STATUS.CONFLICT)) {
        return { status: 'in-use', message: err.message };
      }
      if (isNetworkError(err)) {
        return { status: 'error', message: NETWORK_ERROR_MESSAGE };
      }
      return {
        status: 'error',
        message: 'Não foi possível excluir a subcategoria. Tente novamente.',
      };
    } finally {
      setBusySubcategoryId(null);
    }
  };

  return {
    categories,
    loading,
    error,
    reload,
    create,
    saving,
    remove,
    removingId,
    saveSubcategory,
    removeSubcategory,
    busySubcategoryId,
  };
}
