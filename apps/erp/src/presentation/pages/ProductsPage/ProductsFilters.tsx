import type { Ref } from 'react';
import type { Subcategory } from '../../../domain/category/category.types.js';
import {
  type ProductFilters,
  STATUS_FILTER_OPTIONS,
  STOCK_FILTER_OPTIONS,
  type StatusFilter,
  type StockFilter,
} from './productFilters.js';
import styles from './ProductsFilters.module.css';

function IconBarcode() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="8" x2="7" y2="16" />
      <line x1="10" y1="8" x2="10" y2="16" />
      <line x1="13" y1="8" x2="13" y2="16" />
      <line x1="17" y1="8" x2="17" y2="16" />
    </svg>
  );
}

function IconFilterOff() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h16l-6 7.5V18l-4 2v-8.5z" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  );
}

interface ProductsFiltersProps {
  filters: ProductFilters;
  categories: readonly string[];
  /** Subcategorias da categoria escolhida (vazio: o filtro não aparece). */
  subcategories: readonly Subcategory[];
  searchRef: Ref<HTMLInputElement>;
  onChange: (changes: Partial<ProductFilters>) => void;
  onClear: () => void;
  canClear: boolean;
}

// Busca e filtros do Figma: campos cinza, sem borda, dentro de um card
// branco. Sem rótulo visível, cada campo tem nome para o leitor de tela:
// depois de escolher, ele leria só "Ativo", que parece o status de um
// produto.
export function ProductsFilters({
  filters,
  categories,
  subcategories,
  searchRef,
  onChange,
  onClear,
  canClear,
}: ProductsFiltersProps) {
  return (
    <div className={styles.filters}>
      <div className={styles.searchWrap}>
        <span className={styles.searchIcon} aria-hidden="true">
          <IconBarcode />
        </span>
        {/* data-page-search: o F2 da moldura traz o foco para cá. A busca
            acha nome, categoria, descrição, marca, código e EAN; "tag" no texto
            do Figma são a marca e a categoria, até o produto ter tags. */}
        <input
          ref={searchRef}
          type="text"
          className={styles.searchInput}
          data-page-search
          aria-label="Buscar produtos"
          aria-keyshortcuts="F2"
          placeholder="Buscar por nome, código, código de barras (EAN) ou tag... [F2]"
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
        />
        <span className={styles.searchBadge} aria-hidden="true">
          F2
        </span>
      </div>

      <select
        className={styles.filterSelect}
        aria-label="Filtrar por categoria"
        value={filters.category}
        // A subcategoria é da categoria: trocar uma tira a outra.
        onChange={(e) =>
          onChange({ category: e.target.value, subcategoryId: '' })
        }
      >
        <option value="">Todas as categorias</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>

      {/* Só com uma categoria escolhida que tenha produtos em subcategoria. */}
      {subcategories.length > 0 && (
        <select
          className={styles.filterSelect}
          aria-label="Filtrar por subcategoria"
          value={filters.subcategoryId}
          onChange={(e) => onChange({ subcategoryId: e.target.value })}
        >
          <option value="">Todas as subcategorias</option>
          {subcategories.map((subcategory) => (
            <option key={subcategory.id} value={subcategory.id}>
              {subcategory.name}
            </option>
          ))}
        </select>
      )}

      <select
        className={styles.filterSelect}
        aria-label="Filtrar por status"
        value={filters.status}
        onChange={(e) => onChange({ status: e.target.value as StatusFilter })}
      >
        {STATUS_FILTER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <select
        className={styles.filterSelect}
        aria-label="Filtrar por estoque"
        value={filters.stock}
        onChange={(e) => onChange({ stock: e.target.value as StockFilter })}
      >
        {STOCK_FILTER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        className={styles.clearBtn}
        aria-label="Limpar filtros"
        title="Limpar filtros"
        disabled={!canClear}
        onClick={onClear}
      >
        <IconFilterOff />
        {/* No celular o botão ocupa a linha toda e ganha o texto. */}
        <span className={styles.clearText} aria-hidden="true">
          Limpar filtros
        </span>
      </button>
    </div>
  );
}
