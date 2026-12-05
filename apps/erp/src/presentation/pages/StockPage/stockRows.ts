import { matchesCategoryFilter } from '../../../domain/category/subcategoryFilter.js';
import type { Product } from '../../../domain/product/product.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  getStockLevel,
  getStockSituation,
  type StockLevel,
  type StockSituation,
} from '../../../domain/stock/stockRules.js';
import { toComparableText } from '../../../domain/text/comparableText.js';

/**
 * Uma linha da tela de Estoque: o produto real (nome, foto, categoria,
 * preços, código e EAN) com o estoque (useStock).
 */
export interface StockRow {
  product: Product;
  stock: StockItem;
  level: StockLevel;
  situation: StockSituation;
}

/**
 * Só entram os produtos que têm estoque controlado: são os "monitorados" do
 * cabeçalho. Sem a rota de estoque, o adaptador provisório devolve todos.
 * A ordem é a dos produtos (os mais novos primeiro), para uma linha não
 * mudar de lugar quando o estoque dela muda.
 */
export function buildStockRows(
  products: readonly Product[],
  itemsByProductId: ReadonlyMap<string, StockItem>,
): StockRow[] {
  return products.flatMap((product) => {
    const stock = itemsByProductId.get(product.id);
    if (!stock) return [];
    return [
      {
        product,
        stock,
        level: getStockLevel(stock),
        situation: getStockSituation(stock),
      },
    ];
  });
}

/**
 * Ações de cada produto, iguais na tabela e nos cartões do celular. "Repor"
 * aparece só na linha crítica; nas outras, "Movimentar".
 */
export interface StockRowActions {
  onRestock: (row: StockRow) => void;
  onMove: (row: StockRow) => void;
  onEdit: (row: StockRow) => void;
  onShowMovements: (row: StockRow) => void;
  onChangeMinStock: (row: StockRow) => void;
}

/** "Situação: Todas" ou uma das três do selo. */
export type SituationFilter = 'all' | StockSituation;

export interface StockFilters {
  search: string;
  /** Nome da categoria; vazio é "Todas". */
  category: string;
  /** Id da subcategoria, dentro da categoria; vazio é "Todas". */
  subcategoryId: string;
  situation: SituationFilter;
  /** Id da área (StockLocation); vazio é "Todos". */
  locationId: string;
}

export const NO_FILTERS: StockFilters = {
  search: '',
  category: '',
  subcategoryId: '',
  situation: 'all',
  locationId: '',
};

/**
 * Busca do Figma, "por código, EAN ou Nome": sem diferenciar maiúsculas nem
 * acentos, e com ou sem o "#" do código ("#y5zqc" acha "Y5ZQC"). O leitor de
 * código de barras manda o EAN inteiro, que só um produto tem.
 */
export function matchesStockSearch(row: StockRow, search: string): boolean {
  const query = toComparableText(search.trim()).replace(/^#/, '');
  if (!query) return true;
  return [row.product.name, row.product.code, row.product.barcode ?? ''].some(
    (text) => toComparableText(text).includes(query),
  );
}

export function filterStockRows(
  rows: readonly StockRow[],
  filters: StockFilters,
): StockRow[] {
  return rows.filter(
    (row) =>
      matchesStockSearch(row, filters.search) &&
      matchesCategoryFilter(
        row.product,
        filters.category,
        filters.subcategoryId,
      ) &&
      (filters.situation === 'all' || row.situation === filters.situation) &&
      (!filters.locationId || row.stock.locationId === filters.locationId),
  );
}

export function hasActiveFilters(filters: StockFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.category !== '' ||
    filters.subcategoryId !== '' ||
    filters.situation !== 'all' ||
    filters.locationId !== ''
  );
}
