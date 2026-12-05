import { describe, expect, it } from 'vitest';
import type { Product } from './product.types.js';
import { sortNewestFirst } from './productOrder.js';

function product(id: string, createdAt: string): Product {
  return {
    id,
    name: id,
    category: 'Alimentos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 110,
    pixDiscountPercent: 9.09,
    pixDiscountAmount: 10,
    pixPrice: 100,
    costPrice: 0,
    minStock: 0,
    description: null,
    imageUrl: '',
    code: 'K7P2Q',
    barcode: null,
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt,
    updatedAt: createdAt,
  };
}

describe('sortNewestFirst', () => {
  it('põe os cadastrados mais recentemente primeiro', () => {
    const sorted = sortNewestFirst([
      product('antigo', '2026-09-01T10:00:00.000Z'),
      product('novo', '2026-10-01T10:00:00.000Z'),
      product('meio', '2026-09-15T10:00:00.000Z'),
    ]);

    expect(sorted.map((p) => p.id)).toEqual(['novo', 'meio', 'antigo']);
  });

  it('mantém a mesma ordem para os criados no mesmo instante, venham como vierem', () => {
    const createdAt = '2026-10-01T10:00:00.000Z';
    const a = product('a', createdAt);
    const b = product('b', createdAt);

    expect(sortNewestFirst([b, a])).toEqual([a, b]);
    expect(sortNewestFirst([a, b])).toEqual([a, b]);
  });

  it('não altera a lista recebida', () => {
    const list = [
      product('antigo', '2026-09-01T10:00:00.000Z'),
      product('novo', '2026-10-01T10:00:00.000Z'),
    ];

    sortNewestFirst(list);

    expect(list.map((p) => p.id)).toEqual(['antigo', 'novo']);
  });
});
