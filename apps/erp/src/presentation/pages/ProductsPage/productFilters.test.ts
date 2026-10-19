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
    cashPrice: 1590,
    cardPrice: 1749,
    costPrice: 820,
    description: null,
    imageUrl: '',
    code: 'EL-000',
    barcode: null,
    imageKey: '',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...changes,
  };
}

function extras(changes: Partial<ProductExtras> = {}): ProductExtras {
  return {
    brand: null,
    variant: null,
    originalPrice: null,
    isBestSeller: false,
    ...changes,
  };
}

function stock(productId: string, currentStock: number): StockItem {
  return {
    productId,
    currentStock,
    minStock: 20,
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
  code: 'EL-012',
  barcode: '7891033481023',
});
const CAIXINHA = product('caixinha', {
  name: 'Caixinha de Som BT Portátil',
  code: 'EL-890',
  cashPrice: 9990,
  cardPrice: 10989,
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
    [
      'pilha',
      extras({
        brand: 'PowerMax',
        variant: 'Longa Duração',
      }),
    ],
    ['caixinha', extras({ originalPrice: 11990 })],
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
    ['baixo', ['pilha', 'zerado']],
    ['sem-estoque', ['zerado']],
  ] as const)(
    'Estoque %s (sem o estoque carregado, só em Todos)',
    (stockFilter, expected) => {
      expect(namesFor({ stock: stockFilter })).toEqual(expected);
    },
  );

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

  it('diz se há algum filtro para limpar', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, search: '   ' })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, stock: 'baixo' })).toBe(true);
  });
});
