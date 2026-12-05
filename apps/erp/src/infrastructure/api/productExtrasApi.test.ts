import { describe, expect, it } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { getProductExtras } from './productExtrasApi.js';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    name: 'Produto',
    category: 'Outros',
    subcategoryId: null,
    subcategory: null,
    basePrice: 1100,
    pixDiscountPercent: 9.09,
    pixDiscountAmount: 100,
    pixPrice: 1000,
    costPrice: 500,
    minStock: 0,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    code: 'K7P2Q',
    barcode: null,
    imageKey: 'foto.jpg',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

const PILHA = makeProduct({
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  pixPrice: 1590,
  costPrice: 820,
  minStock: 0,
});

const NO_EXTRAS = {
  isBestSeller: false,
};

describe('campos extras provisórios', () => {
  it.each([
    'Pilha AA Alcalina 4un',
    'Tricô Acolhedor',
    '  RELOGIO minimalista   couro ',
    'Caixinha de Som BT Portátil',
    'Café Especial Moído 500g',
  ])(
    '"%s", nome de um exemplo do Figma, não herda promoção nem Mais Vendido (#280)',
    (name) => {
      expect(getProductExtras(makeProduct({ name, pixPrice: 9990 }))).toEqual(
        NO_EXTRAS,
      );
    },
  );

  it('produto sem os campos no backend fica sem promoção nem Mais Vendido', () => {
    const caneta = makeProduct({ name: 'Caneta Azul', category: 'Papelaria' });

    expect(getProductExtras(caneta)).toEqual(NO_EXTRAS);
  });

  it('não traz mais o preço "de", que é do produto (#243)', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT Portátil',
      pixPrice: 9990,
      originalPrice: 12490,
      originalPixPrice: 11990,
    });

    expect(getProductExtras(caixinha)).not.toHaveProperty('originalPrice');
  });

  it('Mais Vendido do backend vale no lugar do provisório', () => {
    const fromBackend = { ...PILHA, isBestSeller: true } as Product;

    expect(getProductExtras(fromBackend).isBestSeller).toBe(true);
  });

  it('não traz mais a marca nem o detalhe, que são do produto (#216)', () => {
    const extras = getProductExtras({
      ...PILHA,
      brand: 'PowerMax',
      variant: 'Longa Duração',
    });

    expect(extras).not.toHaveProperty('brand');
    expect(extras).not.toHaveProperty('variant');
  });

  it('Mais Vendido null do backend fica no provisório', () => {
    const fromBackend = { ...PILHA, isBestSeller: null } as unknown as Product;

    expect(getProductExtras(fromBackend).isBestSeller).toBe(false);
  });
});
