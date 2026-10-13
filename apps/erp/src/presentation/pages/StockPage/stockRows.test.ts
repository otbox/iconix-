import { describe, expect, it } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  buildStockRows,
  filterStockRows,
  hasActiveFilters,
  matchesStockSearch,
  NO_FILTERS,
} from './stockRows.js';

function product(id: string, name: string, category: string): Product {
  return {
    id,
    name,
    category,
    cashPrice: 1000,
    cardPrice: 1100,
    costPrice: 500,
    description: null,
    imageUrl: '',
    imageKey: '',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
  };
}

function extras(sku: string, barcode: string | null): ProductExtras {
  return {
    brand: null,
    variant: null,
    sku,
    barcode,
    originalPrice: null,
    isBestSeller: false,
  };
}

function stock(
  productId: string,
  currentStock: number,
  locationId: string,
): StockItem {
  return {
    productId,
    currentStock,
    minStock: 20,
    idealStock: 60,
    unit: 'un',
    locationId,
    location: null,
    sublocation: null,
    lastEntry: null,
  };
}

const PRODUCTS = [
  product('pilha', 'Pilha AA Alcalina 4un', 'Eletrônicos'),
  product('cafe', 'Café Especial Moído 500g', 'Alimentos'),
  product('sem-estoque', 'Sacola Retornável', 'Outros'),
];
const EXTRAS = new Map([
  ['pilha', extras('EL-012', '7891033481023')],
  ['cafe', extras('AL-402', '7898877112040')],
  ['sem-estoque', extras('OU-001', null)],
]);
const ITEMS = new Map([
  ['pilha', stock('pilha', 4, 'corredores')],
  ['cafe', stock('cafe', 55, 'prateleiras')],
]);

const ROWS = buildStockRows(PRODUCTS, EXTRAS, ITEMS);

describe('buildStockRows', () => {
  it('junta produto, extras e estoque, com a situação calculada', () => {
    expect(ROWS.map((row) => [row.product.id, row.situation])).toEqual([
      ['pilha', 'critical'],
      ['cafe', 'normal'],
    ]);
    expect(ROWS[0].level).toBe('critical');
    expect(ROWS[1].level).toBe('healthy');
  });

  it('deixa de fora o produto sem estoque controlado', () => {
    expect(ROWS.some((row) => row.product.id === 'sem-estoque')).toBe(false);
  });
});

describe('matchesStockSearch', () => {
  const [pilha, cafe] = ROWS;

  it('acha pelo nome sem diferenciar acento nem maiúscula', () => {
    expect(matchesStockSearch(cafe, 'cafe especial')).toBe(true);
    expect(matchesStockSearch(pilha, 'cafe')).toBe(false);
  });

  it('acha pelo SKU, com ou sem o "#"', () => {
    expect(matchesStockSearch(pilha, 'el-012')).toBe(true);
    expect(matchesStockSearch(pilha, '#EL-012')).toBe(true);
  });

  it('acha pelo EAN inteiro ou por parte dele', () => {
    expect(matchesStockSearch(pilha, '7891033481023')).toBe(true);
    expect(matchesStockSearch(cafe, '7891033481023')).toBe(false);
    expect(matchesStockSearch(cafe, '88771')).toBe(true);
  });

  it('busca vazia ou só com espaços aceita todos', () => {
    expect(matchesStockSearch(pilha, '   ')).toBe(true);
  });
});

describe('filterStockRows', () => {
  const ids = (filters: Partial<typeof NO_FILTERS>) =>
    filterStockRows(ROWS, { ...NO_FILTERS, ...filters }).map(
      (row) => row.product.id,
    );

  it('filtra por categoria, situação e local, juntando os filtros', () => {
    expect(ids({ category: 'Alimentos' })).toEqual(['cafe']);
    expect(ids({ situation: 'critical' })).toEqual(['pilha']);
    expect(ids({ situation: 'warning' })).toEqual([]);
    expect(ids({ locationId: 'prateleiras' })).toEqual(['cafe']);
    expect(ids({ situation: 'critical', locationId: 'prateleiras' })).toEqual(
      [],
    );
  });

  it('sem filtro, devolve todas', () => {
    expect(ids({})).toEqual(['pilha', 'cafe']);
  });
});

describe('hasActiveFilters', () => {
  it('diz se algum filtro está ligado', () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, search: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, situation: 'normal' })).toBe(true);
  });
});
