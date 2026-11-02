import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CartContext } from './CartContext.js';
import {
  addCartItem,
  assertValidCartItemQuantity,
  changeCartItemQuantity,
  removeCartItem,
} from './cartItems.js';
import { loadCartItems, saveCartItems } from './cartStorage.js';

type CartProviderProps = {
  children: ReactNode;
};

export function CartProvider({ children }: CartProviderProps) {
  // Passar a função (e não o resultado dela) faz o React ler o localStorage
  // só na primeira renderização. Como o estado já nasce com o que estava
  // salvo, o efeito abaixo nunca grava um carrinho vazio por cima dele.
  const [items, setItems] = useState(loadCartItems);

  useEffect(() => {
    saveCartItems(items);
  }, [items]);

  const addItem = useCallback((productId: string) => {
    setItems((currentItems) => addCartItem(currentItems, productId));
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((currentItems) => removeCartItem(currentItems, productId));
  }, []);

  const changeItemQuantity = useCallback(
    (productId: string, quantity: number) => {
      // Confere aqui, e não só dentro do setItems: lá o React só calcula o
      // novo estado na renderização, e o erro derrubaria o layout inteiro em
      // vez de chegar a quem chamou.
      assertValidCartItemQuantity(quantity);
      setItems((currentItems) =>
        changeCartItemQuantity(currentItems, productId, quantity),
      );
    },
    [],
  );

  const clearItems = useCallback(() => {
    setItems([]);
  }, []);

  // Mantém o mesmo objeto enquanto os itens não mudam, para não renderizar
  // de novo todo componente que usa o carrinho.
  const cart = useMemo(
    () => ({ items, addItem, removeItem, changeItemQuantity, clearItems }),
    [items, addItem, removeItem, changeItemQuantity, clearItems],
  );

  return <CartContext value={cart}>{children}</CartContext>;
}
