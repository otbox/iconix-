import { useCallback, useMemo, useState } from 'react';

// Situação da caixa "marcar todas" do cabeçalho: "some" é o traço
// (indeterminate) de quando só parte da página está marcada.
export type PageSelectionState = 'none' | 'some' | 'all';

interface UseRowSelectionResult<Id> {
  selectedIds: Id[];
  count: number;
  isSelected: (id: Id) => boolean;
  toggle: (id: Id) => void;
  // Marca todas as linhas da página ou, se já estão todas marcadas, desmarca.
  togglePage: () => void;
  pageState: PageSelectionState;
  clear: () => void;
}

// Linhas marcadas de uma tabela paginada, para as ações em lote (imprimir
// etiquetas, reajuste). A marcação continua ao trocar de página. Com
// `allIds`, uma linha que saiu da lista (excluída, filtrada pelo backend)
// deixa de contar sem precisar ser desmarcada.
export function useRowSelection<Id extends string | number>(
  pageIds: readonly Id[],
  allIds?: readonly Id[],
): UseRowSelectionResult<Id> {
  const [marked, setMarked] = useState<ReadonlySet<Id>>(() => new Set());

  const selectedIds = useMemo(() => {
    if (!allIds) return [...marked];
    const existing = new Set(allIds);
    return [...marked].filter((id) => existing.has(id));
  }, [marked, allIds]);

  const isSelected = useCallback((id: Id) => marked.has(id), [marked]);

  const toggle = useCallback((id: Id) => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const togglePage = useCallback(() => {
    setMarked((prev) => {
      const next = new Set(prev);
      const allMarked = pageIds.every((id) => prev.has(id));
      for (const id of pageIds) {
        if (allMarked) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }, [pageIds]);

  const clear = useCallback(() => setMarked(new Set()), []);

  const markedOnPage = pageIds.filter((id) => marked.has(id)).length;
  let pageState: PageSelectionState = 'some';
  if (markedOnPage === 0) pageState = 'none';
  else if (markedOnPage === pageIds.length) pageState = 'all';

  return {
    selectedIds,
    count: selectedIds.length,
    isSelected,
    toggle,
    togglePage,
    pageState,
    clear,
  };
}
