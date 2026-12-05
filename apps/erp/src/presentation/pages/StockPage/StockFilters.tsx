import { type ReactNode, type Ref, useId } from 'react';
import type { Subcategory } from '../../../domain/category/category.types.js';
import type { StockLocation } from '../../../domain/stock/stock.types.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import {
  IconBarcode,
  IconBell,
  IconFilterLines,
  IconRefresh,
  IconShapes,
  IconShelf,
} from './StockIcons.js';
import styles from './StockFilters.module.css';
import type { SituationFilter, StockFilters as Filters } from './stockRows.js';

type FilterSelectProps = {
  icon: ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
};

// "Categoria: Todas ▾" do Figma: o ícone e o rótulo em negrito ficam fora do
// select, e o select mostra só o valor. O rótulo visível é o nome do campo.
function FilterSelect({
  icon,
  label,
  value,
  onChange,
  children,
}: FilterSelectProps) {
  const id = useId();
  return (
    <div className={styles.select}>
      <span className={styles.selectIcon} aria-hidden="true">
        {icon}
      </span>
      <label htmlFor={id} className={styles.selectLabel}>
        {label}:
      </label>
      <select
        id={id}
        className={styles.selectControl}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </div>
  );
}

type StockFiltersProps = {
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
  categories: readonly string[];
  /** Subcategorias da categoria escolhida (vazio: o filtro não aparece). */
  subcategories: readonly Subcategory[];
  locations: readonly StockLocation[];
  criticalCount: number;
  onRefresh: () => void;
  searchRef: Ref<HTMLInputElement>;
};

// Barra de filtros do Figma: busca com o leitor, Categoria, Situação, Local,
// o chip "Críticos (N)" e o botão de recarregar.
export function StockFilters({
  filters,
  onChange,
  categories,
  subcategories,
  locations,
  criticalCount,
  onRefresh,
  searchRef,
}: StockFiltersProps) {
  const criticalOnly = filters.situation === 'critical';

  return (
    <div className={styles.filters}>
      <div className={styles.search}>
        <span className={styles.searchIcon} aria-hidden="true">
          <IconBarcode />
        </span>
        {/* data-page-search: o F2 da moldura traz o foco para cá. */}
        <input
          ref={searchRef}
          type="search"
          className={styles.searchInput}
          data-page-search
          aria-label="Buscar por código, EAN ou nome"
          placeholder="Buscar por Código, EAN ou Nome... [F2]"
          enterKeyHint="search"
          autoComplete="off"
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
        />
        <Kbd className={styles.searchKey}>F2</Kbd>
      </div>

      <FilterSelect
        icon={<IconShapes />}
        label="Categoria"
        value={filters.category}
        // A subcategoria é da categoria: trocar uma tira a outra.
        onChange={(category) => onChange({ category, subcategoryId: '' })}
      >
        <option value="">Todas</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </FilterSelect>

      {subcategories.length > 0 && (
        <FilterSelect
          icon={<IconShapes />}
          label="Subcategoria"
          value={filters.subcategoryId}
          onChange={(subcategoryId) => onChange({ subcategoryId })}
        >
          <option value="">Todas</option>
          {subcategories.map((subcategory) => (
            <option key={subcategory.id} value={subcategory.id}>
              {subcategory.name}
            </option>
          ))}
        </FilterSelect>
      )}

      <FilterSelect
        icon={<IconFilterLines />}
        label="Situação"
        value={filters.situation}
        onChange={(situation) =>
          onChange({ situation: situation as SituationFilter })
        }
      >
        <option value="all">Todas</option>
        <option value="critical">Crítico</option>
        <option value="warning">Atenção</option>
        <option value="normal">Normal</option>
      </FilterSelect>

      {/* Os locais vêm só de GET /api/v1/stock/locations: sem a rota, não há
          lista de exemplo e o filtro não aparece (#258). */}
      {locations.length > 0 && (
        <FilterSelect
          icon={<IconShelf />}
          label="Local"
          value={filters.locationId}
          onChange={(locationId) => onChange({ locationId })}
        >
          <option value="">Todos</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </FilterSelect>
      )}

      <div className={styles.buttons}>
        {/* O chip é o mesmo filtro da Situação "Crítico": ligado, o select
            mostra "Crítico"; desligado, volta para "Todas". */}
        <button
          type="button"
          className={styles.criticalChip}
          aria-pressed={criticalOnly}
          onClick={() =>
            onChange({ situation: criticalOnly ? 'all' : 'critical' })
          }
        >
          <IconBell />
          Críticos ({criticalCount})
        </button>
        <button
          type="button"
          className={styles.refresh}
          aria-label="Recarregar e limpar filtros"
          title="Recarregar e limpar filtros"
          onClick={onRefresh}
        >
          <IconRefresh />
        </button>
      </div>
    </div>
  );
}
