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
  it('lists each category once, alphabetically, without the API order', () => {
    expect(listCategories(products, null)).toEqual([
      'Eletrônicos',
      'Higiene e Beleza',
      'Vestuário',
    ]);
  });

  it('follows the API order, skipping categories without products', () => {
    expect(
      listCategories(products, [
        'Vestuário',
        'Bebidas',
        'Higiene e Beleza',
        'Eletrônicos',
      ]),
    ).toEqual(['Vestuário', 'Higiene e Beleza', 'Eletrônicos']);
  });

  it('puts the categories missing from the API order at the end, alphabetically', () => {
    expect(
      listCategories(
        [...products, createProduct(5, 'Alimentos')],
        ['Vestuário'],
      ),
    ).toEqual(['Vestuário', 'Alimentos', 'Eletrônicos', 'Higiene e Beleza']);
  });

  it('ignores a category repeated in the API order', () => {
    expect(
      listCategories(products, ['Vestuário', 'Vestuário', 'Eletrônicos']),
    ).toEqual(['Vestuário', 'Eletrônicos', 'Higiene e Beleza']);
  });

  it('returns an empty list when there are no products', () => {
    expect(listCategories([], ['Vestuário'])).toEqual([]);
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
    const groups = groupByCategory(products, ['Vestuário']);

    expect(groups.map(({ category }) => category)).toEqual(
      listCategories(products, ['Vestuário']),
    );
    expect(
      groups.find(({ category }) => category === 'Vestuário')?.products,
    ).toEqual([products[0], products[2]]);
  });

  it('não cria grupo sem produto', () => {
    expect(groupByCategory([], null)).toEqual([]);
    expect(
      groupByCategory(products, null).every(
        (group) => group.products.length > 0,
      ),
    ).toBe(true);
  });
});
