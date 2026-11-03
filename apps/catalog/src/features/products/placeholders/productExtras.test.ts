import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../types.js';
import { getProductExtras } from './productExtras.js';

function createProduct(overrides: Partial<CatalogProduct>): CatalogProduct {
  return {
    isAvailable: true,
    id: 'f3b1c2d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Mouse Simples com Fio',
    category: 'Eletrônicos',
    cashPrice: 3500,
    cardPrice: 3850,
    description: null,
    imageUrl: 'https://cdn.test/produto.jpg',
    ...overrides,
  };
}

describe('getProductExtras', () => {
  it('gives a product no collection, in stock and without promotion', () => {
    const product = createProduct({});

    expect(getProductExtras(product)).toEqual({
      collection: null,
      stockStatus: 'in_stock',
      stockQuantity: null,
      originalPriceInCents: null,
      highlights: [],
      gallery: ['https://cdn.test/produto.jpg'],
    });
  });

  it('reads the stock status from isAvailable', () => {
    expect(
      getProductExtras(createProduct({ isAvailable: false })).stockStatus,
    ).toBe('out_of_stock');
    expect(
      getProductExtras(createProduct({ isAvailable: true })).stockStatus,
    ).toBe('in_stock');
  });

  it('leaves the gallery empty for a product without photo', () => {
    expect(getProductExtras(createProduct({ imageUrl: null })).gallery).toEqual(
      [],
    );
  });

  // Antes, os produtos com o nome dos exemplos do Figma herdavam promoção,
  // destaques, galeria e esgotado de mentira (#281).
  it.each([
    'Relógio Simples',
    'Caixinha de Som BT',
    'Carregador Rápido',
    'Casaco de Lã',
    'Suéter Tricô Grafite',
  ])('invents nothing for a product named "%s"', (name) => {
    const product = createProduct({ name, cashPrice: 3990 });

    expect(getProductExtras(product)).toEqual(
      getProductExtras(createProduct({})),
    );
  });
});
