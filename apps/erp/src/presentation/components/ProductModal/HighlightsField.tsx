import { useEffect, useRef } from 'react';
import {
  HIGHLIGHT_MAX_LENGTH,
  HIGHLIGHTS_MAX_ITEMS,
} from '../../../domain/product/productLimits.js';
import { highlightInputId } from './highlightInputId.js';
import styles from './ProductModal.module.css';

interface HighlightsFieldProps {
  /** Uma linha por característica, na ordem em que o catálogo mostra. */
  rows: string[];
  onChange: (rows: string[]) => void;
  error?: string;
  errorId: string;
}

// Lista editável das características que o catálogo mostra na página do
// produto: adicionar, editar, remover e mudar a ordem. A linha vazia fica na
// tela, mas não é salva.
export function HighlightsField({
  rows,
  onChange,
  error,
  errorId,
}: HighlightsFieldProps) {
  const atLimit = rows.length >= HIGHLIGHTS_MAX_ITEMS;
  // Linha que deve receber o foco depois da próxima renderização: a nova,
  // ou a que ficou no lugar da removida.
  const focusIndexRef = useRef<number | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const index = focusIndexRef.current;
    if (index === null) return;
    focusIndexRef.current = null;
    const target =
      index < rows.length
        ? document.getElementById(highlightInputId(index))
        : addButtonRef.current;
    target?.focus();
  }, [rows]);

  function update(index: number, value: string) {
    onChange(rows.map((row, i) => (i === index ? value : row)));
  }

  function add() {
    if (atLimit) return;
    focusIndexRef.current = rows.length;
    onChange([...rows, '']);
  }

  function remove(index: number) {
    focusIndexRef.current = Math.min(index, rows.length - 2);
    if (rows.length === 1) focusIndexRef.current = 0;
    onChange(rows.filter((_, i) => i !== index));
  }

  function move(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <fieldset
      className={styles.highlights}
      aria-describedby={error ? errorId : 'product-highlights-hint'}
    >
      <legend className={styles.label}>Características</legend>
      {rows.length > 0 && (
        <ol className={styles.highlightList}>
          {rows.map((row, index) => (
            // A posição é a identidade da linha: duas linhas podem ter o
            // mesmo texto, e a ordem muda pelos botões.
            <li key={index} className={styles.highlightRow}>
              <input
                id={highlightInputId(index)}
                type="text"
                autoComplete="off"
                className={`${styles.input}${error ? ` ${styles.error}` : ''}`}
                aria-label={`Característica ${index + 1}`}
                placeholder="Ex: Bateria com até 8 horas de uso"
                maxLength={HIGHLIGHT_MAX_LENGTH}
                value={row}
                onChange={(e) => update(index, e.target.value)}
                aria-invalid={error ? true : undefined}
              />
              <span className={styles.counter} aria-hidden="true">
                {row.length}/{HIGHLIGHT_MAX_LENGTH}
              </span>
              <span className={styles.highlightActions}>
                <button
                  type="button"
                  className={styles.highlightBtn}
                  aria-label={`Subir característica ${index + 1}`}
                  title="Subir"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={styles.highlightBtn}
                  aria-label={`Descer característica ${index + 1}`}
                  title="Descer"
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={styles.highlightBtn}
                  aria-label={`Remover característica ${index + 1}`}
                  title="Remover"
                  onClick={() => remove(index)}
                >
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <span className={styles.hintRow}>
        {error ? (
          <span id={errorId} className={styles.fieldError}>
            {error}
          </span>
        ) : (
          <span id="product-highlights-hint" className={styles.fieldHint}>
            Opcional — aparecem na página do produto no catálogo. Linha vazia
            não é salva.
          </span>
        )}
        <span className={styles.counter}>
          {rows.length}/{HIGHLIGHTS_MAX_ITEMS}
        </span>
      </span>
      <button
        ref={addButtonRef}
        type="button"
        className={styles.highlightAddBtn}
        onClick={add}
        disabled={atLimit}
      >
        <span aria-hidden="true">+ </span>
        Adicionar característica
      </button>
    </fieldset>
  );
}
