import type { ReactNode } from 'react';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import { LAYOUT_OPTIONS } from '../../layoutOptions.js';
import {
  SECTION_LABELS,
  visibleMenuSections,
  type SectionId,
} from '../../navigation.js';
import {
  IconArchive,
  IconCartPlus,
  IconCashRegister,
  IconReceipt,
  IconSliders,
  IconWallet,
} from '../icons.js';
import { Kbd } from '../Kbd/Kbd.js';
import styles from './Sidebar.module.css';

const NAV_ICONS: Record<SectionId, ReactNode> = {
  sale: <IconCartPlus />,
  salesHistory: <IconReceipt />,
  productsAndPrices: <IconArchive />,
  cashClosing: <IconWallet />,
  settings: <IconSliders />,
};

// A caixa ATALHOS RÁPIDOS é informativa: as teclas funcionam na venda em
// andamento. Só entram as que fazem algo ali (o F8 da Sangria / Suprimento
// saiu até existir a sessão de caixa).
const QUICK_SHORTCUTS = [
  { key: 'F2', label: 'F2 Buscar Item' },
  { key: 'F4', label: 'F4 Finalizar Venda' },
  { key: 'ESC', label: 'ESC Cancelar Item' },
  { key: 'F10', label: 'F10 Trocar Operador' },
];

type SidebarProps = {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  online: boolean;
  session: TerminalSession;
};

export function Sidebar({
  activeSection,
  onSelectSection,
  online,
  session,
}: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <IconCashRegister size={28} />
        <div className={styles.brandText}>
          <span className={styles.brandName}>{session.storeBrand}</span>
          <span className={styles.brandSub}>Frente de Caixa</span>
        </div>
      </div>

      <div className={styles.terminal}>
        <div className={styles.terminalRow}>
          <span className={styles.terminalName}>{session.terminalLabel}</span>
          <span className={styles.connection}>
            <span
              className={`${styles.dot}${online ? '' : ` ${styles.dotOffline}`}`}
              aria-hidden="true"
            />
            {online ? 'Online' : 'Offline'}
          </span>
        </div>
        {LAYOUT_OPTIONS.showRegisterAndShift && (
          <div className={styles.terminalRow}>
            <span>{session.registerStatus}</span>
            <span className={styles.shift}>{session.shiftLabel}</span>
          </div>
        )}
      </div>

      <nav className={styles.nav} aria-label="Menu do caixa">
        <ul className={styles.navList}>
          {visibleMenuSections(
            LAYOUT_OPTIONS.showSectionsUnderConstruction,
          ).map((id) => {
            const active = id === activeSection;
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`${styles.navItem}${active ? ` ${styles.active}` : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectSection(id)}
                >
                  {NAV_ICONS[id]}
                  {SECTION_LABELS[id]}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <section className={styles.shortcuts} aria-labelledby="quick-shortcuts">
        <h2 id="quick-shortcuts" className={styles.shortcutsTitle}>
          Atalhos rápidos
        </h2>
        <ul className={styles.shortcutList}>
          {QUICK_SHORTCUTS.map((shortcut) => (
            <li key={shortcut.key} className={styles.shortcutItem}>
              <span>{shortcut.label}</span>
              <Kbd>{shortcut.key}</Kbd>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
