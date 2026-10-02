import { use } from 'react';
import { CartContext, type CartContextValue } from './CartContext.js';

export function useCart(): CartContextValue {
  const cart = use(CartContext);

  if (!cart) {
    throw new Error(
      'useCart precisa ser usado dentro de um <CartProvider> (ele fica no AppLayout)',
    );
  }

  return cart;
}
