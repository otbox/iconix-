import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from './CartProvider.js';
import { CART_STORAGE_KEY, saveCartItems } from './cartStorage.js';
import { useCart } from './useCart.js';

const COAT_ID = '00000000-0000-4000-8000-000000000001';
const SPEAKER_ID = '00000000-0000-4000-8000-000000000002';

// O próprio CartProvider serve de wrapper nos testes; para começar com itens,
// basta salvar o carrinho antes de renderizar, como o navegador faria.
function renderCart() {
  return renderHook(() => useCart(), { wrapper: CartProvider });
}

function getSavedCart(): unknown {
  return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? 'null');
}

describe('useCart', () => {
  it('starts with the cart saved in the browser', () => {
    saveCartItems([{ productId: COAT_ID, quantity: 2 }]);

    const { result } = renderCart();

    expect(result.current.items).toEqual([{ productId: COAT_ID, quantity: 2 }]);
  });

  it('starts empty, without errors, when the saved value is invalid', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem(CART_STORAGE_KEY, 'isso não é um carrinho');

    const { result } = renderCart();

    expect(result.current.items).toEqual([]);
  });

  it('reads the saved cart only once', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    const { result } = renderCart();

    act(() => result.current.addItem(COAT_ID));
    act(() => result.current.addItem(SPEAKER_ID));

    expect(getItemSpy).toHaveBeenCalledTimes(1);
  });

  it('adds a product only once', () => {
    const { result } = renderCart();

    act(() => result.current.addItem(COAT_ID));
    act(() => result.current.addItem(COAT_ID));

    expect(result.current.items).toEqual([{ productId: COAT_ID, quantity: 1 }]);
  });

  it('removes a product from the cart', () => {
    saveCartItems([
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 1 },
    ]);
    const { result } = renderCart();

    act(() => result.current.removeItem(COAT_ID));

    expect(result.current.items).toEqual([
      { productId: SPEAKER_ID, quantity: 1 },
    ]);
  });

  it('changes the quantity of a product', () => {
    saveCartItems([{ productId: COAT_ID, quantity: 1 }]);
    const { result } = renderCart();

    act(() => result.current.changeItemQuantity(COAT_ID, 3));

    expect(result.current.items).toEqual([{ productId: COAT_ID, quantity: 3 }]);
  });

  it('rejects an invalid quantity right away, keeping the cart as it was', () => {
    saveCartItems([{ productId: COAT_ID, quantity: 2 }]);
    const { result } = renderCart();

    expect(() => result.current.changeItemQuantity(COAT_ID, 0)).toThrow(
      RangeError,
    );
    expect(result.current.items).toEqual([{ productId: COAT_ID, quantity: 2 }]);
  });

  it('empties the cart, also in the browser', () => {
    saveCartItems([
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 3 },
    ]);
    const { result } = renderCart();

    act(() => result.current.clearItems());

    expect(result.current.items).toEqual([]);
    expect(getSavedCart()).toEqual([]);
  });

  it('saves every change in the browser', () => {
    const { result } = renderCart();

    act(() => result.current.addItem(COAT_ID));
    expect(getSavedCart()).toEqual([{ productId: COAT_ID, quantity: 1 }]);

    act(() => result.current.removeItem(COAT_ID));
    expect(getSavedCart()).toEqual([]);
  });

  it('keeps working in memory when localStorage is blocked', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Acesso negado', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Acesso negado', 'SecurityError');
    });
    const { result } = renderCart();

    act(() => result.current.addItem(COAT_ID));

    expect(result.current.items).toEqual([{ productId: COAT_ID, quantity: 1 }]);
  });

  it('explains the error when used outside the CartProvider', () => {
    // O React também registra o erro no console; aqui ele só polui a saída.
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useCart())).toThrow(
      'useCart precisa ser usado dentro de um <CartProvider>',
    );
  });
});
