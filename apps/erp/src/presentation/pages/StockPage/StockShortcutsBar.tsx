import { Button } from '../../components/Button/Button.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { IconDownload, IconKeyboard, IconPrinter } from './StockIcons.js';
import styles from './StockShortcutsBar.module.css';

// As teclas que a StockPage atende (useShortcuts e useBarcodeScanner).
const SHORTCUTS = [
  { key: 'F2', label: 'Buscar' },
  { key: 'F6', label: 'Nova Entrada' },
  { key: 'F7', label: 'Histórico NF' },
  { key: 'F8', label: 'Balanço' },
  { key: 'Espaço', label: 'Selecionar' },
  { key: 'L', label: 'Leitor' },
];

type StockShortcutsBarProps = {
  selectedCount: number;
  /** Sem linhas para imprimir ou exportar, os dois botões ficam desligados. */
  canOutput: boolean;
  onPrint: () => void;
  onExport: () => void;
};

// Barra "ATALHOS:" do rodapé do Figma, com Imprimir e Exportar. Os dois usam
// as linhas marcadas; sem nenhuma marcada, as que passam pelos filtros. No
// celular a barra sai (veja o CSS): sem teclado, os atalhos não servem.
export function StockShortcutsBar({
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
        {SHORTCUTS.map(({ key, label }) => (
          <li key={key}>
            <Kbd tone="accent" label={label} className={styles.chip}>
              {key}
            </Kbd>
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
