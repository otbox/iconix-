import { useCallback, useRef, useState, type RefObject } from 'react';
import type { Product } from '../../../domain/product/product.types.js';

interface UseProductDeletionOptions {
  /** Recarrega a listagem e avisa "Produto excluído" depois da exclusão. */
  onDeleted: () => void;
  /** Para onde vai o foco depois da exclusão, já que a lixeira some junto com a linha. */
  focusAfterDeleteRef: RefObject<HTMLElement | null>;
}

// Estado da confirmação de exclusão da listagem: qual produto está na caixa
// e para onde volta o foco. O aviso de sucesso é o mesmo do cadastro e da
// edição, e fica com a página.
export function useProductDeletion({
  onDeleted,
  focusAfterDeleteRef,
}: UseProductDeletionOptions) {
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const open = useCallback((product: Product, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setProductToDelete(product);
  }, []);

  // Cancelou: nada muda e o foco volta para a lixeira que abriu a caixa.
  const cancel = useCallback(() => {
    setProductToDelete(null);
    triggerRef.current?.focus();
  }, []);

  const finish = useCallback(() => {
    setProductToDelete(null);
    triggerRef.current = null;
    onDeleted();
    focusAfterDeleteRef.current?.focus();
  }, [onDeleted, focusAfterDeleteRef]);

  return { productToDelete, open, cancel, finish };
}
