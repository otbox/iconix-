import { matchesCategoryFilter } from '../../../domain/category/subcategoryFilter.js';
import { isOutOfStock } from '../../../domain/stock/stockRules.js';
import type { ProductListItem } from './productListItem.js';
import { matchesProductSearch } from './productSearch.js';

export type StatusFilter =
  | ''
  | 'ativo'
  | 'inativo'
  | 'mais-vendido'
  | 'promocao'
  | 'promocao-agendada'
  | 'reposicao';

export type StockFilter = '' | 'em-estoque' | 'baixo' | 'sem-estoque';

export interface ProductFilters {
  search: string;
  category: string;
  /** Id da subcategoria, dentro da categoria escolhida; vazio é "Todas". */
  subcategoryId: string;
  status: StatusFilter;
  stock: StockFilter;
}

export const EMPTY_FILTERS: ProductFilters = {
  search: '',
  category: '',
  subcategoryId: '',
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
  { value: 'promocao-agendada', label: 'Promoção agendada' },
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
    filters.subcategoryId ||
    filters.status ||
    filters.stock,
  );
}

/** Em promoção agora: o backend mandou o preço "de" (#243). */
export function isInPromotion(item: ProductListItem): boolean {
  return item.discountPercent !== null;
}

/** Com uma promoção que ainda vai começar. */
export function hasScheduledPromotion(item: ProductListItem): boolean {
  return item.scheduledPromotion !== null;
}

/**
 * Abaixo do mínimo, zerado ou não: os "críticos", o selo Reposição e o "Repor
 * estoque →". Já o "estoque baixo" (abaixo) deixa os zerados de fora.
 */
export function needsRestock(item: ProductListItem): boolean {
  return item.stockSituation === 'critical';
}

/**
 * Estoque baixo: tem pelo menos uma unidade, mas menos que o mínimo do
 * próprio produto. É o filtro Estoque e o "N com estoque baixo" do cabeçalho.
 */
export function isLowStock(item: ProductListItem): boolean {
  const { stock } = item;
  return Boolean(
    stock && !isOutOfStock(stock) && stock.currentStock < stock.minStock,
  );
}

/** Em estoque: tem unidades e está no mínimo do produto ou acima dele. */
function isInStock(item: ProductListItem): boolean {
  const { stock } = item;
  return Boolean(
    stock && !isOutOfStock(stock) && stock.currentStock >= stock.minStock,
  );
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
    case 'promocao-agendada':
      return hasScheduledPromotion(item);
    case 'reposicao':
      return needsRestock(item);
  }
}

// Os três grupos não se sobrepõem, e cada um usa o mínimo do próprio produto:
// "Sem estoque" é o zerado, "Estoque baixo" vai de 1 unidade até abaixo do
// mínimo e "Em estoque" é do mínimo para cima. Sem o estoque carregado, o
// produto só aparece em "Todos".
function matchesStock(item: ProductListItem, stock: StockFilter): boolean {
  if (stock === '') return true;
  if (!item.stock) return false;
  switch (stock) {
    case 'em-estoque':
      return isInStock(item);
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
    matchesProductSearch(item.product, filters.search) &&
    matchesCategoryFilter(
      item.product,
      filters.category,
      filters.subcategoryId,
    ) &&
    matchesStatus(item, filters.status) &&
    matchesStock(item, filters.stock)
  );
}
