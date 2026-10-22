import { createContext } from 'react';
import type { CartItem } from './types.js';

export type CartContextValue = {
  items: CartItem[];
  addItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  changeItemQuantity: (productId: string, quantity: number) => void;
  /** Esvazia o carrinho (ex.: depois que o cliente confirma o pedido enviado). */
  clearItems: () => void;
};

// Fica em um arquivo próprio para o CartProvider.tsx exportar só o componente
// (o Fast Refresh do Vite precisa disso). O valor null indica "fora do
// CartProvider", e o useCart avisa com um erro claro.
export const CartContext = createContext<CartContextValue | null>(null);
