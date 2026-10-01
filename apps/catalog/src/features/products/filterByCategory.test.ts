import { describe, expect, it } from 'vitest';
import { filterByCategory, listCategories } from './filterByCategory.js';
import type { CatalogProduct } from './types.js';

function createProduct(id: string, category: string): CatalogProduct {
  return {
    id,
    name: `Produto ${id}`,
    category,
    sellingPrice: 1000,
    description: null,
    imageUrl: null,
  };
}

const products = [
  createProduct('1', 'Roupas'),
  createProduct('2', 'Eletrônicos'),
  createProduct('3', 'Roupas'),
  createProduct('4', 'Bijuterias'),
];

describe('listCategories', () => {
  it('lists each category once, in alphabetical order', () => {
    expect(listCategories(products)).toEqual([
      'Bijuterias',
      'Eletrônicos',
      'Roupas',
    ]);
  });

  it('returns an empty list when there are no products', () => {
    expect(listCategories([])).toEqual([]);
  });
});

describe('filterByCategory', () => {
  it('keeps only the products of the selected category', () => {
    expect(filterByCategory(products, 'Roupas').map(({ id }) => id)).toEqual([
      '1',
      '3',
    ]);
  });

  it('returns every product when no category is selected', () => {
    expect(filterByCategory(products, null)).toEqual(products);
  });
});
