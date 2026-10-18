import { useCallback, useMemo, useState } from 'react';
import {
  addProductToCart,
  changeCartLineQuantity,
  quantityInCart,
  removeCartLine,
  summarizeCart,
  type CartLine,
} from '../../domain/sale/cart.js';
import type { PdvProduct } from '../../domain/sale/product.types.js';
import {
  checkStock,
  STOCK_RULE_MODE,
  type StockCheck,
} from '../../domain/sale/stockRule.js';

/** Sacola da venda em andamento e a linha selecionada (alvo do ESC). */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const summary = useMemo(() => summarizeCart(lines), [lines]);

  // O item que acabou de entrar fica selecionado: o ESC logo depois de uma
  // leitura errada cancela justamente ele. O estoque é conferido com o que já
  // está na sacola mais a unidade que entra; bloqueado, a sacola não muda.
  const addProduct = useCallback(
    (product: PdvProduct): StockCheck => {
      const check = checkStock(
        product.stockQuantity,
        quantityInCart(lines, product.id) + 1,
        STOCK_RULE_MODE,
      );
      if (check.outcome === 'block') return check;
      setLines((current) => addProductToCart(current, product));
      setSelectedProductId(product.id);
      return check;
    },
    [lines],
  );

  /** Devolve a conferência do estoque quando a quantidade sobe ("+"). */
  const changeQuantity = useCallback(
    (productId: string, quantity: number): StockCheck | null => {
      const line = lines.find((item) => item.product.id === productId);
      const check =
        line && quantity > line.quantity
          ? checkStock(line.product.stockQuantity, quantity, STOCK_RULE_MODE)
          : null;
      if (check?.outcome === 'block') return check;
      setLines((current) =>
        changeCartLineQuantity(current, productId, quantity),
      );
      if (quantity <= 0) {
        setSelectedProductId((selected) =>
          selected === productId ? null : selected,
        );
      }
      return check;
    },
    [lines],
  );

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
