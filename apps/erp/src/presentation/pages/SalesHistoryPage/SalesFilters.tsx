import { useId, useState } from 'react';
import type { SalesFilters as Filters } from '../../../domain/sale/sale.types.js';
import {
  isDateKey,
  type PeriodPreset,
} from '../../../domain/sale/salesFilters.js';
import styles from './SalesHistoryPage.module.css';
import { IconCalendar, IconLock } from './SalesIcons.js';

const PRESETS: { id: Exclude<PeriodPreset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: 'last7', label: '7 dias' },
  { id: 'month', label: 'Mês' },
];

type ProductOption = { id: string; name: string };

type SalesFiltersProps = {
  filters: Filters;
  preset: PeriodPreset;
  products: ProductOption[];
  onPreset: (preset: Exclude<PeriodPreset, 'custom'>) => void;
  onPeriod: (period: { from: string; to: string }) => void;
  onProduct: (productId: string | null) => void;
};

// Filtros aprovados na UX (#205): período (Hoje, 7 dias, Mês ou datas),
// produto e forma de pagamento, esta travada enquanto o caixa só aceita
// dinheiro. O filtro de operador fica de fora: a venda ainda não guarda
// quem a fez.
export function SalesFilters({
  filters,
  preset,
  products,
  onPreset,
  onPeriod,
  onProduct,
}: SalesFiltersProps) {
  const fromId = useId();
  const toId = useId();
  const productId = useId();
  const paymentId = useId();
  // As datas digitadas só viram filtro quando formam um período válido.
  const [draft, setDraft] = useState<{ from: string; to: string } | null>(null);
  const showDates = preset === 'custom' || draft !== null;
  const dates = draft ?? { from: filters.from, to: filters.to };
  const inverted =
    isDateKey(dates.from) && isDateKey(dates.to) && dates.from > dates.to;

  function changeDate(field: 'from' | 'to', value: string) {
    const next = { ...dates, [field]: value };
    setDraft(next);
    if (isDateKey(next.from) && isDateKey(next.to) && next.from <= next.to) {
      onPeriod(next);
    }
  }

  const selectedMissing =
    filters.productId !== null &&
    !products.some((product) => product.id === filters.productId);

  return (
    <section className={styles.filtersCard} aria-label="Filtros">
      <div className={styles.periodRow}>
        <div className={styles.periodChips} role="group" aria-label="Período">
          {PRESETS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={styles.chip}
              aria-pressed={preset === id && draft === null}
              onClick={() => {
                setDraft(null);
                onPreset(id);
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={styles.chip}
            aria-pressed={showDates}
            onClick={() => setDraft({ from: filters.from, to: filters.to })}
          >
            <IconCalendar />
            Datas customizadas
          </button>
        </div>

        {showDates && (
          <div className={styles.dateFields}>
            <label htmlFor={fromId} className={styles.fieldLabel}>
              De
            </label>
            <input
              id={fromId}
              type="date"
              className={styles.input}
              value={dates.from}
              max={dates.to || undefined}
              onChange={(e) => changeDate('from', e.target.value)}
            />
            <label htmlFor={toId} className={styles.fieldLabel}>
              Até
            </label>
            <input
              id={toId}
              type="date"
              className={styles.input}
              value={dates.to}
              min={dates.from || undefined}
              onChange={(e) => changeDate('to', e.target.value)}
            />
            {inverted && (
              <p className={styles.fieldError} role="alert">
                A data inicial não pode ser depois da final.
              </p>
            )}
          </div>
        )}
      </div>

      <div className={styles.selectRow}>
        <div className={styles.field}>
          <label htmlFor={productId} className={styles.fieldLabel}>
            Produto
          </label>
          <select
            id={productId}
            className={styles.input}
            value={filters.productId ?? ''}
            onChange={(e) => onProduct(e.target.value || null)}
          >
            <option value="">Todos os produtos</option>
            {selectedMissing && (
              <option value={filters.productId ?? ''}>
                Produto fora do cadastro
              </option>
            )}
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={paymentId} className={styles.fieldLabel}>
            Forma de pagamento
            <IconLock />
          </label>
          <select
            id={paymentId}
            className={styles.input}
            disabled
            aria-describedby={`${paymentId}-hint`}
          >
            <option>Dinheiro</option>
          </select>
          <span id={`${paymentId}-hint`} className={styles.fieldHint}>
            Disponível quando houver Pix/cartão
          </span>
        </div>
      </div>
    </section>
  );
}
