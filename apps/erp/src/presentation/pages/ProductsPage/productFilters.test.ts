import { describe, expect, it } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  matchesProductFilters,
  type ProductFilters,
} from './productFilters.js';
import { buildProductListItems } from './productListItem.js';

function product(id: string, changes: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    category: 'Eletrônicos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 1749,
    pixDiscountPercent: 9.09,
    pixDiscountAmount: 159,
    pixPrice: 1590,
    costPrice: 820,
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

function extras(changes: Partial<ProductExtras> = {}): ProductExtras {
  return {
    isBestSeller: false,
    ...changes,
  };
}

function stock(
  productId: string,
  currentStock: number,
  minStock = 20,
): StockItem {
  return {
    productId,
    currentStock,
    minStock,
    idealStock: 60,
    unit: 'un',
    locationId: null,
    location: null,
    sublocation: null,
    lastEntry: null,
  };
}

const PILHA = product('pilha', {
  name: 'Pilha AA Alcalina 4un',
  brand: 'PowerMax',
  variant: 'Longa Duração',
  code: 'EL-012',
  barcode: '7891033481023',
});
const CAIXINHA = product('caixinha', {
  name: 'Caixinha de Som BT Portátil',
  code: 'EL-890',
  basePrice: 10989,
  pixDiscountPercent: 9.09,
  pixDiscountAmount: 999,
  pixPrice: 9990,
  originalPrice: 12088,
  originalPixPrice: 11990,
});
const CAFE = product('cafe', {
  name: 'Café Especial',
  category: 'Alimentos',
  code: 'AL-402',
});
const VELA = product('vela', { name: 'Vela', isActiveInCatalog: false });
const ZERADO = product('zerado', { name: 'Zerado' });
const NOVO = product('novo', { name: 'Produto novo' });

const items = buildProductListItems(
  [PILHA, CAIXINHA, CAFE, VELA, ZERADO, NOVO],
  new Map([
    ['pilha', extras()],
    ['caixinha', extras()],
    ['cafe', extras({ isBestSeller: true })],
    ['vela', extras()],
    ['zerado', extras()],
    ['novo', extras()],
  ]),
  // O "novo" foi cadastrado depois da carga do estoque.
  new Map([
    ['pilha', stock('pilha', 4)],
    ['caixinha', stock('caixinha', 30)],
    ['cafe', stock('cafe', 45)],
    ['vela', stock('vela', 40)],
    ['zerado', stock('zerado', 0)],
  ]),
);

function namesFor(changes: Partial<ProductFilters>) {
  const filters = { ...EMPTY_FILTERS, ...changes };
  return items
    .filter((item) => matchesProductFilters(item, filters))
    .map((item) => item.product.id);
}

describe('filtros de Produtos & Preços', () => {
  it.each([
    ['ativo', ['pilha', 'caixinha', 'cafe', 'zerado', 'novo']],
    ['inativo', ['vela']],
    ['mais-vendido', ['cafe']],
    ['promocao', ['caixinha']],
    ['reposicao', ['pilha', 'zerado']],
  ] as const)('Status %s', (status, expected) => {
    expect(namesFor({ status })).toEqual(expected);
  });

  it.each([
    ['em-estoque', ['caixinha', 'cafe', 'vela']],
    ['baixo', ['pilha']],
    ['sem-estoque', ['zerado']],
  ] as const)(
    'Estoque %s (sem o estoque carregado, só em Todos)',
    (stockFilter, expected) => {
      expect(namesFor({ stock: stockFilter })).toEqual(expected);
    },
  );

  it('separa sem estoque, baixo e em estoque pelo mínimo de cada produto', () => {
    const byMinimum = buildProductListItems(
      [
        product('folgado'),
        product('no-minimo'),
        product('abaixo'),
        product('uma-unidade'),
        product('zerado'),
        product('zerado-sem-minimo'),
        product('sem-minimo'),
      ],
      new Map(
        [
          'folgado',
          'no-minimo',
          'abaixo',
          'uma-unidade',
          'zerado',
          'zerado-sem-minimo',
          'sem-minimo',
        ].map((id) => [id, extras()]),
      ),
      new Map([
        ['folgado', stock('folgado', 10, 5)],
        ['no-minimo', stock('no-minimo', 10, 10)],
        ['abaixo', stock('abaixo', 9, 10)],
        ['uma-unidade', stock('uma-unidade', 1, 3)],
        ['zerado', stock('zerado', 0, 10)],
        ['zerado-sem-minimo', stock('zerado-sem-minimo', 0, 0)],
        ['sem-minimo', stock('sem-minimo', 2, 0)],
      ]),
    );
    const idsFor = (stockFilter: ProductFilters['stock']) =>
      byMinimum
        .filter((item) =>
          matchesProductFilters(item, { ...EMPTY_FILTERS, stock: stockFilter }),
        )
        .map((item) => item.product.id);

    expect(idsFor('sem-estoque')).toEqual(['zerado', 'zerado-sem-minimo']);
    expect(idsFor('baixo')).toEqual(['abaixo', 'uma-unidade']);
    expect(idsFor('em-estoque')).toEqual([
      'folgado',
      'no-minimo',
      'sem-minimo',
    ]);
    // Cada produto cai em um grupo só.
    expect(
      idsFor('sem-estoque').length +
        idsFor('baixo').length +
        idsFor('em-estoque').length,
    ).toBe(byMinimum.length);
  });

  it('junta busca, categoria, status e estoque', () => {
    expect(
      namesFor({ search: 'pilha', category: 'Eletrônicos', stock: 'baixo' }),
    ).toEqual(['pilha']);
    expect(namesFor({ category: 'Alimentos', status: 'promocao' })).toEqual([]);
  });

  it.each([
    ['o código com "#"', '#EL-012'],
    ['o código sem "#"', 'el-012'],
    ['o EAN', '7891033481023'],
    ['a marca', 'powermax'],
    ['o detalhe, sem acento', 'longa duracao'],
  ])('a busca acha %s', (_, search) => {
    expect(namesFor({ search })).toEqual(['pilha']);
  });

  it('com a subcategoria, só os produtos do par categoria + subcategoria', () => {
    const subItems = buildProductListItems(
      [
        product('cabo-c', { category: 'Cabos', subcategoryId: 's-c' }),
        product('cabo-i', { category: 'Cabos', subcategoryId: 's-i' }),
        product('cabo', { category: 'Cabos' }),
      ],
      // Sem extras, o produto ainda não entra na lista.
      new Map(['cabo-c', 'cabo-i', 'cabo'].map((id) => [id, extras()])),
      new Map(),
    );
    const idsFor = (subcategoryId: string) =>
      subItems
        .filter((item) =>
          matchesProductFilters(item, {
            ...EMPTY_FILTERS,
            category: 'Cabos',
            subcategoryId,
          }),
        )
        .map((item) => item.product.id);

    expect(idsFor('')).toEqual(['cabo-c', 'cabo-i', 'cabo']);
    expect(idsFor('s-c')).toEqual(['cabo-c']);
  });

  it('diz se há algum filtro para limpar', () => {
    expect(hasActiveFilters({ ...EMPTY_FILTERS, subcategoryId: 's1' })).toBe(
      true,
    );
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, search: '   ' })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, stock: 'baixo' })).toBe(true);
  });
});
