import { useCallback, useMemo, useState } from 'react';
import {
  addProductToCart,
  changeCartLineQuantity,
  removeCartLine,
  summarizeCart,
  type CartLine,
} from '../../domain/sale/cart.js';
import type { PdvProduct } from '../../domain/sale/product.types.js';

/** Sacola da venda em andamento e a linha selecionada (alvo do ESC). */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const summary = useMemo(() => summarizeCart(lines), [lines]);

  // O item que acabou de entrar fica selecionado: o ESC logo depois de uma
  // leitura errada cancela justamente ele.
  const addProduct = useCallback((product: PdvProduct) => {
    setLines((current) => addProductToCart(current, product));
    setSelectedProductId(product.id);
  }, []);

  const changeQuantity = useCallback((productId: string, quantity: number) => {
    setLines((current) => changeCartLineQuantity(current, productId, quantity));
    if (quantity <= 0) {
      setSelectedProductId((selected) =>
        selected === productId ? null : selected,
      );
    }
  }, []);

  const removeLine = useCallback((productId: string) => {
    setLines((current) => removeCartLine(current, productId));
    setSelectedProductId((selected) =>
      selected === productId ? null : selected,
    );
  }, []);

  /** ESC: tira a linha selecionada ou, sem seleção, a última. */
  const cancelSelectedOrLast = useCallback((): CartLine | null => {
    const target =
      lines.find((line) => line.product.id === selectedProductId) ??
      lines[lines.length - 1];
    if (!target) return null;
    removeLine(target.product.id);
    return target;
  }, [lines, selectedProductId, removeLine]);

  const clear = useCallback(() => {
    setLines([]);
    setSelectedProductId(null);
  }, []);

  return {
    lines,
    summary,
    selectedProductId,
    selectLine: setSelectedProductId,
    addProduct,
    changeQuantity,
    removeLine,
    cancelSelectedOrLast,
    clear,
  };
}
