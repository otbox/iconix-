import { useId } from 'react';
import styles from './ProductsShortcutsBar.module.css';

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
// o mesmo que a tecla. No celular a barra não aparece, porque não há teclado
// físico.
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
    </div>
  );
}
