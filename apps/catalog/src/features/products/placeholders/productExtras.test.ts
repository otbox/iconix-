import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../types.js';
import { getProductExtras } from './productExtras.js';
import { getMostSearchedProducts } from './productRankings.js';

function createProduct(overrides: Partial<CatalogProduct>): CatalogProduct {
  return {
    id: 'f3b1c2d4-0000-4000-8000-000000000001',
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
  it('gives any other product a reference from its category and id, in stock and without promotion', () => {
    const product = createProduct({});

    expect(getProductExtras(product)).toEqual({
      referenceCode: expect.stringMatching(/^EL-\d{3}$/),
      collection: null,
      stockStatus: 'in_stock',
      stockQuantity: null,
      originalPriceInCents: null,
      highlights: [],
      gallery: ['https://cdn.test/produto.jpg'],
    });
  });

  it('keeps the same reference for the same product and changes it for another id', () => {
    const product = createProduct({});
    const otherProduct = createProduct({
      id: 'f3b1c2d4-0000-4000-8000-000000000002',
    });

    expect(getProductExtras(product).referenceCode).toBe(
      getProductExtras({ ...product }).referenceCode,
    );
    expect(getProductExtras(otherProduct).referenceCode).not.toBe(
      getProductExtras(product).referenceCode,
    );
  });

  it('leaves the gallery empty for a product without photo', () => {
    expect(getProductExtras(createProduct({ imageUrl: null })).gallery).toEqual(
      [],
    );
  });

  it('finds the Figma examples by name, ignoring accents and case', () => {
    const extras = getProductExtras(
      createProduct({ name: 'relogio SIMPLES', category: 'Outros' }),
    );

    expect(extras.referenceCode).toBe('RL-065');
    expect(extras.collection).toBe('Coleção Essencial');
    expect(extras.stockStatus).toBe('in_stock');
  });

  it('puts the "Carregador Rápido" on sale from R$ 49,90', () => {
    const extras = getProductExtras(
      createProduct({ name: 'Carregador Rápido', cashPrice: 3990 }),
    );

    expect(extras.originalPriceInCents).toBe(4990);
  });

  it.each([
    ['equal to', 4990],
    ['lower than', 5990],
  ])(
    'shows no promotion when the example original price is %s the selling price',
    (_, cashPrice) => {
      const extras = getProductExtras(
        createProduct({ name: 'Carregador Rápido', cashPrice }),
      );

      expect(extras.originalPriceInCents).toBeNull();
    },
  );

  it('gives the "Caixinha de Som BT" its promotion, highlights and a gallery', () => {
    const extras = getProductExtras(
      createProduct({ name: 'Caixinha de Som BT', cashPrice: 9990 }),
    );

    expect(extras.referenceCode).toBe('EL-099');
    expect(extras.originalPriceInCents).toBe(11990);
    expect(extras.highlights).toHaveLength(3);
    expect(extras.gallery.length).toBeGreaterThan(1);
  });

  it('marks the "Casaco de Lã" as out of stock', () => {
    const extras = getProductExtras(
      createProduct({ name: 'Casaco de Lã', category: 'Vestuário' }),
    );

    expect(extras).toMatchObject({
      referenceCode: 'LJ-4491',
      collection: 'Vestuário Unissex',
      stockStatus: 'out_of_stock',
      stockQuantity: 0,
    });
  });

  it('leaves the last 2 units of the "Suéter Tricô Grafite"', () => {
    const extras = getProductExtras(
      createProduct({ name: 'Suéter Tricô Grafite', category: 'Vestuário' }),
    );

    expect(extras).toMatchObject({
      stockStatus: 'low_stock',
      stockQuantity: 2,
    });
  });
});

describe('getMostSearchedProducts', () => {
  const products = [
    createProduct({ id: '1', name: 'Relógio Simples' }),
    createProduct({ id: '2', name: 'Caixinha de Som BT' }),
    createProduct({ id: '3', name: 'Casaco de Lã' }),
  ];

  it('returns the first products of the list for now', () => {
    expect(getMostSearchedProducts(products, 2)).toEqual(products.slice(0, 2));
  });

  it('returns every product when the list is shorter than asked', () => {
    expect(getMostSearchedProducts(products.slice(0, 1), 2)).toHaveLength(1);
  });
});
