import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../products/types.js';
import { buildCartOrder } from './cartOrder.js';
import { buildCartSummary } from './cartSummary.js';
import { buildOrderMessage } from './whatsAppOrder.js';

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

const watch: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000003',
  code: 'Y5ZQC',
  name: 'Relógio Simples',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 6500,
  basePrice: 7150,
  description: null,
  imageUrl: null,
  images: [],
};

const REMOVED_PRODUCT_ID = '00000000-0000-4000-8000-000000000099';

describe('buildCartOrder', () => {
  // O preço em vigor é o que o catálogo recebe na hora: na promoção, o
  // promocional; o "de" nunca entra no pedido.
  it('orders a product on sale at the promotional price, also in the WhatsApp message', () => {
    const coatOnSale: CatalogProduct = {
      ...coat,
      pixPrice: 7192,
      basePrice: 7911,
      originalPrice: 9889,
      originalPixPrice: 8990,
      promotionEndsAt: '2026-11-21T02:59:59.999Z',
    };
    const order = buildCartOrder(
      buildCartSummary([{ productId: coat.id, quantity: 2 }], [coatOnSale]),
    );

    expect(order.items[0].unitPriceInCents).toBe(7192);
    expect(order.totalInCents).toBe(14384);
    const message = buildOrderMessage(order).replace(/ /g, ' ');
    expect(message).toContain('- 2x Casaco de Lã — R$ 143,84');
    expect(message).toContain('Total estimado: R$ 143,84');
    expect(message).not.toContain('89,90');
  });

  it('leaves a sold out product out of the order', () => {
    const soldOutWatch = { ...watch, isAvailable: false };
    const summary = buildCartSummary(
      [
        { productId: coat.id, quantity: 1 },
        { productId: soldOutWatch.id, quantity: 1 },
      ],
      [coat, soldOutWatch],
    );

    expect(buildCartOrder(summary)).toEqual({
      items: [
        {
          productId: coat.id,
          name: 'Casaco de Lã',
          quantity: 1,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 8990,
    });
  });

  it('lists each product with name, quantity and unit price, plus the total', () => {
    const summary = buildCartSummary(
      [
        { productId: coat.id, quantity: 1 },
        { productId: watch.id, quantity: 2 },
      ],
      [coat, watch],
    );

    expect(buildCartOrder(summary)).toEqual({
      items: [
        {
          productId: coat.id,
          name: 'Casaco de Lã',
          quantity: 1,
          unitPriceInCents: 8990,
        },
        {
          productId: watch.id,
          name: 'Relógio Simples',
          quantity: 2,
          unitPriceInCents: 6500,
        },
      ],
      totalInCents: 21990,
    });
  });

  it('leaves out the products that left the catalog', () => {
    const summary = buildCartSummary(
      [
        { productId: REMOVED_PRODUCT_ID, quantity: 1 },
        { productId: coat.id, quantity: 1 },
      ],
      [coat],
    );

    expect(buildCartOrder(summary)).toEqual({
      items: [
        {
          productId: coat.id,
          name: 'Casaco de Lã',
          quantity: 1,
          unitPriceInCents: 8990,
        },
      ],
      totalInCents: 8990,
    });
  });
});
