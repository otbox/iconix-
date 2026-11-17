import { describe, expect, it } from 'vitest';
import {
  filterByCategory,
  groupByCategory,
  listCategories,
} from './filterByCategory.js';
import type { CatalogProduct } from './types.js';

// Ids no formato UUID e categorias do enum do backend (PRODUCT_CATEGORIES).
function productId(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function createProduct(index: number, category: string): CatalogProduct {
  return {
    isAvailable: true,
    id: productId(index),
    code: 'Y5ZQC',
    name: `Produto ${index}`,
    category,
    collection: null,
    highlights: [],
    pixPrice: 1000,
    basePrice: 1100,
    description: null,
    imageUrl: null,
    images: [],
  };
}

const products = [
  createProduct(1, 'Vestuário'),
  createProduct(2, 'Eletrônicos'),
  createProduct(3, 'Vestuário'),
  createProduct(4, 'Higiene e Beleza'),
];

describe('listCategories', () => {
  // A ordem em si é testada em placeholders/categoryOrder.test.ts.
  it('lists each category once, in the order of the Figma chips', () => {
    expect(listCategories(products)).toEqual([
      'Eletrônicos',
      'Higiene e Beleza',
      'Vestuário',
    ]);
  });

  it('returns an empty list when there are no products', () => {
    expect(listCategories([])).toEqual([]);
  });
});

describe('filterByCategory', () => {
  it('keeps only the products of the selected category', () => {
    expect(filterByCategory(products, 'Vestuário').map(({ id }) => id)).toEqual(
      [productId(1), productId(3)],
    );
  });

  it('returns every product when no category is selected', () => {
    expect(filterByCategory(products, null)).toEqual(products);
  });
});

describe('groupByCategory', () => {
  it('agrupa os produtos por categoria, na ordem dos chips', () => {
    const groups = groupByCategory(products);

    expect(groups.map(({ category }) => category)).toEqual(
      listCategories(products),
    );
    expect(
      groups.find(({ category }) => category === 'Vestuário')?.products,
    ).toEqual([products[0], products[2]]);
  });

  it('não cria grupo sem produto', () => {
    expect(groupByCategory([])).toEqual([]);
    expect(
      groupByCategory(products).every((group) => group.products.length > 0),
    ).toBe(true);
  });
});
