import { describe, expect, it } from 'vitest';
import type {
  Product,
  ProductPromotion,
} from '../../../domain/product/product.types.js';
import { buildProductChanges } from '../../components/ProductModal/productEdit.js';
import { buildProductCsvRows } from './productCsv.js';
import { EMPTY_FILTERS, matchesProductFilters } from './productFilters.js';
import {
  buildProductListItems,
  describeBadge,
  describePromotionPeriod,
} from './productListItem.js';

// Promoção na lista de Produtos & Preços (#244): o selo, o preço "de", o
// período e o filtro saem do que o backend manda no produto.

const PERIOD = { type: 'percent' as const, value: 20 };

function promotion(
  status: ProductPromotion['status'],
  startsOn = '2026-11-18',
  endsOn = '2026-11-20',
): ProductPromotion {
  return { ...PERIOD, startsOn, endsOn, status };
}

// R$ 100, sem desconto no Pix.
function product(id: string, changes: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    category: 'Eletrônicos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 10000,
    pixDiscountPercent: 0,
    pixDiscountAmount: 0,
    pixPrice: 10000,
    originalPrice: null,
    originalPixPrice: null,
    promotionEndsAt: null,
    promotion: null,
    costPrice: 4000,
    minStock: 0,
    description: null,
    imageUrl: '',
    code: 'EL-000',
    barcode: null,
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...changes,
  };
}

// 20% de hoje até sexta: o backend manda R$ 80 em vigor e R$ 100 como "de".
const ACTIVE = product('vigente', {
  basePrice: 8000,
  pixPrice: 8000,
  originalPrice: 10000,
  originalPixPrice: 10000,
  promotionEndsAt: '2026-11-21T02:59:59.999Z',
  promotion: promotion('active'),
});
// Período vencido: o backend volta ao preço normal sozinho, sem "de".
const EXPIRED = product('vencida', {
  promotion: promotion('expired', '2026-11-01', '2026-11-10'),
});
const SCHEDULED = product('agendada', {
  promotion: promotion('scheduled', '2026-11-25', '2026-11-30'),
});
const NONE = product('sem-promocao');

const items = buildProductListItems(
  [ACTIVE, EXPIRED, SCHEDULED, NONE],
  new Map(
    [ACTIVE, EXPIRED, SCHEDULED, NONE].map((p) => [
      p.id,
      { isBestSeller: false },
    ]),
  ),
  new Map(),
);
const byId = new Map(items.map((item) => [item.product.id, item]));

function idsFor(status: (typeof EMPTY_FILTERS)['status']) {
  return items
    .filter((item) => matchesProductFilters(item, { ...EMPTY_FILTERS, status }))
    .map((item) => item.product.id);
}

describe('promoção na lista', () => {
  it('R$ 100 com 20% até sexta: selo "Promoção -20%" e período "até 20/11"', () => {
    const item = byId.get('vigente')!;
    expect(describeBadge(item.badge)).toBe('Promoção -20%');
    expect(describePromotionPeriod(item)).toBe('até 20/11');
  });

  it('período vencido: o selo some sem ação manual', () => {
    const item = byId.get('vencida')!;
    expect(describeBadge(item.badge)).toBe('Ativo');
    expect(item.discountPercent).toBeNull();
    expect(describePromotionPeriod(item)).toBeNull();
  });

  it('promoção agendada é indicada, mas ainda sem selo de promoção', () => {
    const item = byId.get('agendada')!;
    expect(describeBadge(item.badge)).toBe('Ativo');
    expect(describePromotionPeriod(item)).toBe('Agendada: 25/11 a 30/11');
  });

  it('filtro Promoção traz só a vigente; Promoção agendada, só a agendada', () => {
    expect(idsFor('promocao')).toEqual(['vigente']);
    expect(idsFor('promocao-agendada')).toEqual(['agendada']);
  });

  it('a planilha leva o preço "de" e o fim que o backend manda', () => {
    const [header, ...rows] = buildProductCsvRows(items);
    const deColumn = header.indexOf('Preço "de" no cartão (promoção)');
    const endColumn = header.indexOf('Fim da promoção');
    expect(rows[0][deColumn]).toBe('100,00');
    expect(rows[0][endColumn]).toBe('20/11/2026');
    expect(rows[1][deColumn]).toBe('');
    expect(rows[1][endColumn]).toBe('');
  });

  it('editar um produto em promoção não grava o preço promocional', () => {
    const changes = buildProductChanges(ACTIVE, {
      name: ACTIVE.name,
      category: ACTIVE.category,
      subcategoryId: '',
      brand: '',
      variant: '',
      collection: '',
      highlights: [],
      // O formulário abre com o preço normal, R$ 100.
      basePrice: 10000,
      pixDiscountPercent: 0,
      costPrice: ACTIVE.costPrice,
      minStock: 0,
      barcode: '',
      description: '',
      isActiveInCatalog: true,
      isFeatured: false,
      supplierId: '',
      image: null,
    });
    expect(changes).not.toHaveProperty('basePrice');
  });
});
