import { describe, expect, it } from 'vitest';
import { filterBySearchTerm } from './searchProducts.js';
import type { CatalogProduct } from './types.js';

function createProduct(id: string, name: string): CatalogProduct {
  return {
    isAvailable: true,
    id,
    code: 'Y5ZQC',
    name,
    category: 'Outros',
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
  createProduct('1', 'Relógio Simples'),
  createProduct('2', 'Relógio Esportivo Classic'),
  createProduct('3', 'Caixinha de Som BT'),
];

function namesFor(searchTerm: string): string[] {
  return filterBySearchTerm(products, searchTerm).map(({ name }) => name);
}

describe('filterBySearchTerm', () => {
  it('finds products by part of the name', () => {
    expect(namesFor('som')).toEqual(['Caixinha de Som BT']);
  });

  it('ignores accents and letter case', () => {
    expect(namesFor('RELOGIO')).toEqual([
      'Relógio Simples',
      'Relógio Esportivo Classic',
    ]);
  });

  it('ignores spaces around the term', () => {
    expect(namesFor('  simples  ')).toEqual(['Relógio Simples']);
  });

  // Mesma normalização do termo que o backend grava no ranking.
  it('treats repeated spaces inside the term as one', () => {
    expect(namesFor('relogio   simples')).toEqual(['Relógio Simples']);
  });

  it('returns every product when the term is empty', () => {
    expect(filterBySearchTerm(products, '   ')).toEqual(products);
  });

  it('returns no products when nothing matches', () => {
    expect(namesFor('perfume')).toEqual([]);
  });
});
