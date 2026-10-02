import { describe, expect, it, vi } from 'vitest';
import {
  CART_STORAGE_KEY,
  loadCartItems,
  saveCartItems,
} from './cartStorage.js';

const COAT_ID = '00000000-0000-4000-8000-000000000001';
const SPEAKER_ID = '00000000-0000-4000-8000-000000000002';

function silenceWarnings() {
  return vi.spyOn(console, 'warn').mockImplementation(() => {});
}

describe('loadCartItems', () => {
  it('returns an empty cart when nothing was saved', () => {
    expect(loadCartItems()).toEqual([]);
  });

  it('returns the saved items', () => {
    saveCartItems([
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 2 },
    ]);

    expect(loadCartItems()).toEqual([
      { productId: COAT_ID, quantity: 1 },
      { productId: SPEAKER_ID, quantity: 2 },
    ]);
  });

  it('keeps only the known fields of each saved item', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([{ productId: COAT_ID, quantity: 1, price: 8990 }]),
    );

    expect(loadCartItems()).toEqual([{ productId: COAT_ID, quantity: 1 }]);
  });

  it.each([
    ['broken JSON', '[{'],
    ['an object instead of a list', '{"productId":"1","quantity":1}'],
    ['an item without id', '[{"quantity":1}]'],
    ['an empty id', '[{"productId":"","quantity":1}]'],
    ['a zero quantity', `[{"productId":"${COAT_ID}","quantity":0}]`],
    ['a fractional quantity', `[{"productId":"${COAT_ID}","quantity":1.5}]`],
    [
      'the same product twice',
      `[{"productId":"${COAT_ID}","quantity":1},{"productId":"${COAT_ID}","quantity":2}]`,
    ],
  ])('starts with an empty cart when the saved value has %s', (_, value) => {
    const warnSpy = silenceWarnings();
    localStorage.setItem(CART_STORAGE_KEY, value);

    expect(loadCartItems()).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('starts with an empty cart when localStorage is blocked', () => {
    const warnSpy = silenceWarnings();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Acesso negado', 'SecurityError');
    });

    expect(loadCartItems()).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();
  });
});

describe('saveCartItems', () => {
  it('saves the items under the versioned key', () => {
    saveCartItems([{ productId: COAT_ID, quantity: 1 }]);

    expect(localStorage.getItem(CART_STORAGE_KEY)).toBe(
      `[{"productId":"${COAT_ID}","quantity":1}]`,
    );
  });

  it('does not throw when localStorage refuses to save', () => {
    const warnSpy = silenceWarnings();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Sem espaço', 'QuotaExceededError');
    });

    expect(() =>
      saveCartItems([{ productId: COAT_ID, quantity: 1 }]),
    ).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });
});
