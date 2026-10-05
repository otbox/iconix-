import { useId } from 'react';
import { getPageItems } from './pageItems.js';
import styles from './Pagination.module.css';

function IconChevron({ direction }: { direction: 'left' | 'right' }) {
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
      <polyline
        points={direction === 'left' ? '15 18 9 12 15 6' : '9 18 15 12 9 6'}
      />
    </svg>
  );
}

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  // "Anterior" e "Próxima" escritos (Produtos & Preços) ou setas ‹ ›
  // (Gestão & Estoque).
  controls?: 'text' | 'arrows';
  // Nome da navegação para o leitor de tela, quando há mais de uma na tela.
  label?: string;
  className?: string;
};

// Paginação "Anterior 1 2 3 … 24 Próxima" do Figma. Com uma página só, não
// aparece.
export function Pagination({
  page,
  totalPages,
  onPageChange,
  controls = 'text',
  label = 'Paginação',
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const arrows = controls === 'arrows';

  return (
    <nav
      aria-label={label}
      className={`${styles.pagination}${arrows ? ` ${styles.arrows}` : ''}${className ? ` ${className}` : ''}`}
    >
      <button
        type="button"
        className={`${styles.pageBtn} ${styles.stepBtn}`}
        disabled={page <= 1}
        aria-label={arrows ? 'Página anterior' : undefined}
        onClick={() => onPageChange(page - 1)}
      >
        {arrows ? <IconChevron direction="left" /> : 'Anterior'}
      </button>
      {getPageItems(page, totalPages).map((item, index) =>
        item === 'ellipsis' ? (
          <span key={`ellipsis-${index}`} className={styles.ellipsis}>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`${styles.pageBtn}${item === page ? ` ${styles.current}` : ''}`}
            aria-label={`Página ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        className={`${styles.pageBtn} ${styles.stepBtn}`}
        disabled={page >= totalPages}
        aria-label={arrows ? 'Próxima página' : undefined}
        onClick={() => onPageChange(page + 1)}
      >
        {arrows ? <IconChevron direction="right" /> : 'Próxima'}
      </button>
    </nav>
  );
}

type PageSizeSelectProps = {
  value: number;
  options: readonly number[];
  onChange: (pageSize: number) => void;
};

// "Itens por pág: 15" do rodapé da tela de Estoque. Fica separado da
// paginação porque no Figma ele vai do outro lado do rodapé, junto da
// contagem.
export function PageSizeSelect({
  value,
  options,
  onChange,
}: PageSizeSelectProps) {
  const id = useId();
  return (
    <span className={styles.pageSize}>
      <label htmlFor={id}>Itens por pág:</label>
      <select
        id={id}
        className={styles.pageSizeSelect}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </span>
  );
}
