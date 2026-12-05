import { describe, expect, it } from 'vitest';
import { filterBySubcategory, listSubcategories } from './filterByCategory.js';
import type { CatalogProduct } from './types.js';

function createProduct(
  index: number,
  category: string,
  subcategory: string | null,
): CatalogProduct {
  return {
    isAvailable: true,
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    code: 'Y5ZQC',
    name: `Produto ${index}`,
    category,
    subcategoryId: subcategory ? `sub-${subcategory}` : null,
    subcategory,
    collection: null,
    highlights: [],
    images: [],
    pixPrice: 1000,
    basePrice: 1100,
    description: null,
    imageUrl: null,
  };
}

const products = [
  createProduct(1, 'Cabos', 'Type-C'),
  createProduct(2, 'Cabos', 'Motorola'),
  createProduct(3, 'Cabos', 'Type-C'),
  createProduct(4, 'Cabos', null),
  createProduct(5, 'Eletrônicos', 'Fones'),
  createProduct(6, 'Outros', null),
];

describe('listSubcategories', () => {
  it('lists the subcategories of the category once, alphabetically', () => {
    expect(listSubcategories(products, 'Cabos')).toEqual([
      'Motorola',
      'Type-C',
    ]);
  });

  it('is empty for a category without subcategories', () => {
    expect(listSubcategories(products, 'Outros')).toEqual([]);
  });

  it('is empty without a category', () => {
    expect(listSubcategories(products, null)).toEqual([]);
  });

  it('treats a product without the field as having no subcategory', () => {
    const legacy: CatalogProduct = { ...products[0] };
    delete legacy.subcategory;
    delete legacy.subcategoryId;
    expect(listSubcategories([legacy], 'Cabos')).toEqual([]);
  });
});

describe('filterBySubcategory', () => {
  it('keeps only the products of the subcategory', () => {
    expect(
      filterBySubcategory(products, 'Type-C').map(({ name }) => name),
    ).toEqual(['Produto 1', 'Produto 3']);
  });

  it('keeps every product without a subcategory filter', () => {
    expect(filterBySubcategory(products, null)).toBe(products);
  });
});
