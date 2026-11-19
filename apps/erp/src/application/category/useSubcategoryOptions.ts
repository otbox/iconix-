import { useCallback, useEffect, useState } from 'react';
import type { Subcategory } from '../../domain/category/category.types.js';
import { fetchCategoryList } from '../../infrastructure/api/categoryApi.js';

interface UseSubcategoryOptionsResult {
  /** As subcategorias da categoria (pelo nome, que é o que o produto guarda). */
  subcategoriesOf: (category: string) => Subcategory[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

// Subcategorias de cada categoria, para o campo do formulário de produto.
// Carrega ao abrir o formulário: uma subcategoria criada na gestão de
// categorias já aparece no próximo cadastro.
export function useSubcategoryOptions(): UseSubcategoryOptionsResult {
  const [byCategory, setByCategory] = useState<Map<string, Subcategory[]>>(
    () => new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchCategoryList()
      .then((categories) =>
        setByCategory(
          new Map(
            categories.map((category) => [
              category.name,
              category.subcategories,
            ]),
          ),
        ),
      )
      .catch(() => setError('Não foi possível carregar as subcategorias.'))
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

  const subcategoriesOf = (category: string) => byCategory.get(category) ?? [];

  return { subcategoriesOf, loading, error, reload };
}
