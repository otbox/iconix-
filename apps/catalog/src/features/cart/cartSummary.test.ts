import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../products/types.js';
import { buildCartSummary } from './cartSummary.js';

const coat: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000001',
  code: 'Y5ZQC',
  name: 'Casaco de Lã',
  category: 'Vestuário',
  collection: null,
  highlights: [],
  pixPrice: 8990,
  basePrice: 9889,
  description: null,
  imageUrl: null,
  images: [],
};

const charger: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000002',
  code: 'Y5ZQC',
  name: 'Carregador Rápido USB-C',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 3990,
  basePrice: 4389,
  description: null,
  imageUrl: null,
  images: [],
};

const REMOVED_PRODUCT_ID = '00000000-0000-4000-8000-000000000099';

describe('buildCartSummary', () => {
  it('uses the current catalog data and keeps the order of the cart', () => {
    const summary = buildCartSummary(
      [
        { productId: charger.id, quantity: 1 },
        { productId: coat.id, quantity: 1 },
      ],
      [coat, charger],
    );

    expect(summary.lines).toEqual([
      {
        status: 'available',
        product: charger,
        quantity: 1,
        subtotalInCents: 3990,
      },
      {
        status: 'available',
        product: coat,
        quantity: 1,
        subtotalInCents: 8990,
      },
    ]);
  });

  it('adds the prices in cents, multiplied by the quantity', () => {
    const summary = buildCartSummary(
      [
        { productId: coat.id, quantity: 2 },
        { productId: charger.id, quantity: 1 },
      ],
      [coat, charger],
    );

    // 2 × 89,90 + 39,90 = 219,70
    expect(summary.totalInCents).toBe(21970);
  });

  it('marks a product that left the catalog and leaves it out of the total', () => {
    const summary = buildCartSummary(
      [
        { productId: REMOVED_PRODUCT_ID, quantity: 1 },
        { productId: coat.id, quantity: 1 },
      ],
      [coat],
    );

    expect(summary.lines[0]).toEqual({
      status: 'unavailable',
      productId: REMOVED_PRODUCT_ID,
    });
    expect(summary.totalInCents).toBe(8990);
  });

  it('marks a product that sold out and leaves it out of the total', () => {
    const soldOutCoat = { ...coat, isAvailable: false };

    const summary = buildCartSummary(
      [
        { productId: soldOutCoat.id, quantity: 2 },
        { productId: charger.id, quantity: 1 },
      ],
      [soldOutCoat, charger],
    );

    expect(summary.lines[0]).toEqual({
      status: 'outOfStock',
      product: soldOutCoat,
      quantity: 2,
    });
    expect(summary.totalInCents).toBe(3990);
  });

  it('returns an empty summary for an empty cart', () => {
    expect(buildCartSummary([], [coat])).toEqual({
      lines: [],
      totalInCents: 0,
    });
  });
});
