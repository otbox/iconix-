import { isOutOfStock } from '../../../domain/stock/stockRules.js';
import type { ProductListItem } from './productListItem.js';
import { matchesProductSearch } from './productSearch.js';

export type StatusFilter =
  '' | 'ativo' | 'inativo' | 'mais-vendido' | 'promocao' | 'reposicao';

export type StockFilter = '' | 'em-estoque' | 'baixo' | 'sem-estoque';

export interface ProductFilters {
  search: string;
  category: string;
  status: StatusFilter;
  stock: StockFilter;
}

export const EMPTY_FILTERS: ProductFilters = {
  search: '',
  category: '',
  status: '',
  stock: '',
};

// A primeira opção de cada filtro é o "Todos" do Figma.
export const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: StatusFilter;
  label: string;
}> = [
  { value: '', label: 'Status: Todos' },
  { value: 'ativo', label: 'Ativo' },
  { value: 'inativo', label: 'Inativo' },
  { value: 'mais-vendido', label: 'Mais Vendido' },
  { value: 'promocao', label: 'Promoção' },
  { value: 'reposicao', label: 'Reposição' },
];

export const STOCK_FILTER_OPTIONS: ReadonlyArray<{
  value: StockFilter;
  label: string;
}> = [
  { value: '', label: 'Estoque: Todos' },
  { value: 'em-estoque', label: 'Em estoque' },
  { value: 'baixo', label: 'Estoque baixo' },
  { value: 'sem-estoque', label: 'Sem estoque' },
];

export function hasActiveFilters(filters: ProductFilters): boolean {
  return Boolean(
    filters.search.trim() ||
    filters.category ||
    filters.status ||
    filters.stock,
  );
}

export function isInPromotion(item: ProductListItem): boolean {
  return item.discountPercent !== null;
}

/** Abaixo do mínimo (ou zerado): o "com estoque baixo" e os "críticos". */
export function isLowStock(item: ProductListItem): boolean {
  return item.stockSituation === 'critical';
}

// O filtro Status olha o que o produto é, e não só o selo da linha: o selo
// mostra um só (Inativo, Reposição, Promoção, Mais Vendido, Ativo, nessa
// ordem), mas "Promoção" traz todos os produtos em promoção, os mesmos que o
// card "Promoções vigentes" conta, mesmo os que estão fora do catálogo ou
// com o selo Reposição.
function matchesStatus(item: ProductListItem, status: StatusFilter): boolean {
  switch (status) {
    case '':
      return true;
    case 'ativo':
      return item.product.isActiveInCatalog;
    case 'inativo':
      return !item.product.isActiveInCatalog;
    case 'mais-vendido':
      return item.extras.isBestSeller;
    case 'promocao':
      return isInPromotion(item);
    case 'reposicao':
      return isLowStock(item);
  }
}

// "Estoque baixo" é o mesmo grupo do "N com estoque baixo" do cabeçalho e
// do "Ver estoque baixo →", e inclui os zerados; "Em estoque" é do mínimo para
// cima. Sem o estoque carregado, o produto só aparece em "Todos".
function matchesStock(item: ProductListItem, stock: StockFilter): boolean {
  if (stock === '') return true;
  if (!item.stock) return false;
  switch (stock) {
    case 'em-estoque':
      return !isLowStock(item);
    case 'baixo':
      return isLowStock(item);
    case 'sem-estoque':
      return isOutOfStock(item.stock);
  }
}

export function matchesProductFilters(
  item: ProductListItem,
  filters: ProductFilters,
): boolean {
  return (
    matchesProductSearch(item.product, filters.search, item.extras) &&
    (!filters.category || item.product.category === filters.category) &&
    matchesStatus(item, filters.status) &&
    matchesStock(item, filters.stock)
  );
}
