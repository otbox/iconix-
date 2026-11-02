import { Button } from '../../components/Button/Button.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { IconDownload, IconKeyboard, IconPrinter } from './StockIcons.js';
import styles from './StockShortcutsBar.module.css';

/** Uma tecla que a StockPage atende (useShortcuts e useBarcodeScanner). */
export interface StockShortcut {
  /** A tecla como aparece no chip: "F2", "Espaço". */
  key: string;
  /** O nome da tecla no aria-keyshortcuts: "F2", "Space". */
  ariaKey: string;
  label: string;
  /** O mesmo que a tecla faz (#259). */
  onClick: () => void;
}

type StockShortcutsBarProps = {
  shortcuts: readonly StockShortcut[];
  selectedCount: number;
  /** Sem linhas para imprimir ou exportar, os dois botões ficam desligados. */
  canOutput: boolean;
  onPrint: () => void;
  onExport: () => void;
};

// Barra "ATALHOS:" do rodapé do Figma, com Imprimir e Exportar. Cada chip
// também é um botão que faz o mesmo que a tecla, como na barra de Produtos
// (#259). Imprimir e Exportar usam as linhas marcadas; sem nenhuma marcada,
// as que passam pelos filtros. No celular a barra sai (veja o CSS): sem
// teclado, os atalhos não servem.
export function StockShortcutsBar({
  shortcuts,
  selectedCount,
  canOutput,
  onPrint,
  onExport,
}: StockShortcutsBarProps) {
  return (
    <section className={styles.bar} aria-labelledby="stock-shortcuts-title">
      <h2 id="stock-shortcuts-title" className={styles.title}>
        <IconKeyboard />
        Atalhos:
      </h2>
      <ul className={styles.list}>
        {shortcuts.map(({ key, ariaKey, label, onClick }) => (
          <li key={key}>
            <button
              type="button"
              className={styles.chipButton}
              aria-keyshortcuts={ariaKey}
              onClick={onClick}
            >
              <Kbd tone="accent" label={label} className={styles.chip}>
                {key}
              </Kbd>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.output}>
        {selectedCount > 0 && (
          <span className={styles.selection}>
            {selectedCount === 1
              ? '1 selecionado'
              : `${selectedCount} selecionados`}
          </span>
        )}
        <Button
          variant="outline"
          icon={<IconPrinter />}
          className={styles.outputButton}
          disabled={!canOutput}
          onClick={onPrint}
        >
          Imprimir
        </Button>
        <span className={styles.divider} aria-hidden="true" />
        <Button
          variant="outline"
          icon={<IconDownload />}
          className={styles.outputButton}
          disabled={!canOutput}
          onClick={onExport}
        >
          Exportar
        </Button>
      </div>
    </section>
  );
}
