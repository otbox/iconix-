import { isValidCartItemQuantity } from './cartItems.js';
import type { CartItem } from './types.js';

// O ":v1" permite mudar o formato salvo no futuro sem ler um carrinho antigo
// como se fosse do formato novo.
export const CART_STORAGE_KEY = 'loja-es:carrinho:v1';

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { productId, quantity } = value as Record<string, unknown>;
  return (
    typeof productId === 'string' &&
    productId !== '' &&
    isValidCartItemQuantity(quantity)
  );
}

// O valor salvo pode ter sido editado à mão ou vir de uma versão antiga do
// catálogo, então é conferido antes de virar estado.
function isCartItemList(value: unknown): value is CartItem[] {
  if (!Array.isArray(value) || !value.every(isCartItem)) {
    return false;
  }

  const productIds = value.map((item) => item.productId);
  return new Set(productIds).size === productIds.length;
}

export function loadCartItems(): CartItem[] {
  try {
    const storedValue = window.localStorage.getItem(CART_STORAGE_KEY);
    if (storedValue === null) {
      return [];
    }

    const parsedValue: unknown = JSON.parse(storedValue);
    if (!isCartItemList(parsedValue)) {
      console.warn('Carrinho salvo no navegador em formato inválido', {
        storedValue,
      });
      return [];
    }

    // Guarda só os campos conhecidos, caso o valor salvo tenha outros.
    return parsedValue.map(({ productId, quantity }) => ({
      productId,
      quantity,
    }));
  } catch (error) {
    // JSON quebrado ou localStorage bloqueado (ex.: cookies desativados).
    console.warn('Não foi possível ler o carrinho salvo no navegador', {
      error,
    });
    return [];
  }
}

export function saveCartItems(items: CartItem[]) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    // Sem localStorage o carrinho continua funcionando; ele só não sobrevive
    // a recarregar a página.
    console.warn('Não foi possível salvar o carrinho no navegador', { error });
  }
}
