import { describe, expect, it, vi } from 'vitest';
import { mockProductExtras } from '../../../../test/mockProductExtras.js';
import type { CatalogProduct } from '../../types.js';
import { getAvailableSuggestions } from './availableSuggestions.js';

vi.mock('../../placeholders/productExtras.js', { spy: true });

function createProduct(
  id: string,
  name: string,
  category = 'Vestuário',
): CatalogProduct {
  return {
    isAvailable: true,
    id: `00000000-0000-4000-8000-00000000000${id}`,
    code: 'Y5ZQC',
    name,
    category,
    collection: null,
    highlights: [],
    pixPrice: 9990,
    basePrice: 10989,
    description: null,
    imageUrl: null,
    images: [],
  };
}

// O produto esgotado da página; o estoque é simulado com mockProductExtras.
const coat = createProduct('1', 'Casaco de Lã');

describe('getAvailableSuggestions', () => {
  it('suggests up to 2 other products of the same category, in catalog order', () => {
    const cardigan = createProduct('2', 'Cardigan Suave');
    const sweater = createProduct('3', 'Suéter Tricô Grafite');
    const scarf = createProduct('4', 'Cachecol Listrado');
    const watch = createProduct('5', 'Relógio Simples', 'Outros');

    expect(
      getAvailableSuggestions(coat, [watch, coat, cardigan, sweater, scarf]),
    ).toEqual([cardigan, sweater]);
  });

  it('leaves out the products that are also sold out', () => {
    const anotherSoldOutCoat = createProduct('2', 'Casaco de lã');
    const cardigan = createProduct('3', 'Cardigan Suave');
    mockProductExtras({
      [coat.id]: { stockStatus: 'out_of_stock' },
      [anotherSoldOutCoat.id]: { stockStatus: 'out_of_stock' },
    });

    expect(
      getAvailableSuggestions(coat, [coat, anotherSoldOutCoat, cardigan]),
    ).toEqual([cardigan]);
  });

  it('returns nothing when the category has no other product', () => {
    expect(
      getAvailableSuggestions(coat, [
        coat,
        createProduct('2', 'Relógio Simples', 'Outros'),
      ]),
    ).toEqual([]);
  });
});
