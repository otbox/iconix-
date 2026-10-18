import { describe, expect, it } from 'vitest';
import {
  addCartItem,
  changeCartItemQuantity,
  removeCartItem,
} from './cartItems.js';
import type { CartItem } from './types.js';

const COAT_ID = '00000000-0000-4000-8000-000000000001';
const SPEAKER_ID = '00000000-0000-4000-8000-000000000002';

describe('addCartItem', () => {
  it('adds the product with quantity 1 at the end of the list', () => {
    const items: CartItem[] = [{ productId: COAT_ID, quantity: 2 }];

    expect(addCartItem(items, SPEAKER_ID)).toEqual([
      { productId: COAT_ID, quantity: 2 },
      { productId: SPEAKER_ID, quantity: 1 },
    ]);
  });

  it('returns the same list when the product is already in the cart', () => {
    const items: CartItem[] = [{ productId: COAT_ID, quantity: 2 }];

    expect(addCartItem(items, COAT_ID)).toBe(items);
  });
});

describe('removeCartItem', () => {
  it('removes only the given product', () => {
    const items: CartItem[] = [
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 1 },
    ];

    expect(removeCartItem(items, COAT_ID)).toEqual([
      { productId: SPEAKER_ID, quantity: 1 },
    ]);
  });
});

describe('changeCartItemQuantity', () => {
  it('changes the quantity of the given product', () => {
    const items: CartItem[] = [
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 1 },
    ];

    expect(changeCartItemQuantity(items, SPEAKER_ID, 3)).toEqual([
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 3 },
    ]);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects the quantity %s', (quantity) => {
    const items: CartItem[] = [{ productId: COAT_ID, quantity: 1 }];

    expect(() => changeCartItemQuantity(items, COAT_ID, quantity)).toThrow(
      RangeError,
    );
  });
});
