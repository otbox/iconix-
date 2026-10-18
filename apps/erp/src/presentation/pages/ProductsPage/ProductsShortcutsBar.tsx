import { useId } from 'react';
import styles from './ProductsShortcutsBar.module.css';

function IconScanner() {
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
      <circle cx="12" cy="12" r="2" />
      <path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" />
    </svg>
  );
}

export interface ShortcutAction {
  /** A tecla como aparece no chip: "F2", "Espaço". */
  key: string;
  /** O nome da tecla no aria-keyshortcuts: "F2", "Space". */
  ariaKey: string;
  label: string;
  onClick: () => void;
  /** No Figma, "[Espaço] Marcar" é cinza e sem negrito. */
  subtle?: boolean;
}

// Barra "ATALHOS OPERACIONAIS" do Figma. Cada chip também é um botão que faz
// o mesmo que a tecla. "Leitor EAN pronto": o leitor de código de barras
// funciona em qualquer ponto da página (useBarcodeScanner). No celular a
// barra não aparece, porque não há teclado físico.
export function ProductsShortcutsBar({
  shortcuts,
}: {
  shortcuts: ShortcutAction[];
}) {
  const labelId = useId();
  return (
    <div className={styles.bar}>
      <span className={styles.label} id={labelId}>
        Atalhos operacionais:
      </span>
      <div className={styles.list} role="group" aria-labelledby={labelId}>
        {shortcuts.map((shortcut) => (
          <button
            key={shortcut.key}
            type="button"
            className={`${styles.chip}${shortcut.subtle ? ` ${styles.subtle}` : ''}`}
            aria-keyshortcuts={shortcut.ariaKey}
            onClick={shortcut.onClick}
          >
            {/* Os colchetes são só visuais: o leitor de tela lê "F2 Busca". */}
            <span aria-hidden="true">[</span>
            <kbd className={styles.key}>{shortcut.key}</kbd>
            <span aria-hidden="true">]</span> {shortcut.label}
          </button>
        ))}
      </div>
      <p className={styles.scanner}>
        <span className={styles.scannerIcon} aria-hidden="true">
          <IconScanner />
        </span>
        Leitor EAN pronto
      </p>
    </div>
  );
}
