import { Button } from '../../components/Button/Button.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { IconDownload, IconKeyboard, IconPrinter } from './StockIcons.js';
import styles from './StockShortcutsBar.module.css';

// As teclas que a StockPage atende (useShortcuts e useBarcodeScanner). O
// rótulo do F7 é o da lista de movimentações, o mesmo do botão do topo.
export type StockShortcutKey = 'F2' | 'F6' | 'F7' | 'F8' | 'Espaço' | 'L';

const SHORTCUTS: Array<{ key: StockShortcutKey; label: string }> = [
  { key: 'F2', label: 'Buscar' },
  { key: 'F6', label: 'Nova Entrada' },
  { key: 'F7', label: 'Movimentações' },
  { key: 'F8', label: 'Balanço' },
  { key: 'Espaço', label: 'Selecionar' },
  { key: 'L', label: 'Leitor' },
];

type StockShortcutsBarProps = {
  shortcuts: readonly StockShortcut[];
  selectedCount: number;
  /** Sem linhas para imprimir ou exportar, os dois botões ficam desligados. */
  canOutput: boolean;
  onShortcut: (key: StockShortcutKey) => void;
  onPrint: () => void;
  onExport: () => void;
};

// Barra "ATALHOS:" do rodapé do Figma, com Imprimir e Exportar. Cada chip faz
// o que a tecla faz, para quem usa o mouse. Os dois botões de saída usam as
// linhas marcadas; sem nenhuma marcada, as que passam pelos filtros. No
// celular a barra sai (veja o CSS): sem teclado, os atalhos não servem.
export function StockShortcutsBar({
  shortcuts,
  selectedCount,
  canOutput,
  onShortcut,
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
              onClick={() => onShortcut(key)}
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
