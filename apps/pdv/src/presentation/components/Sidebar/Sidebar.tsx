import type { ReactNode } from 'react';
import type { TerminalSession } from '../../../domain/terminal/terminalSession.types.js';
import { SECTION_LABELS, type SectionId } from '../../navigation.js';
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

const NAV_ITEMS: { id: SectionId; icon: ReactNode }[] = [
  { id: 'sale', icon: <IconCartPlus /> },
  { id: 'salesHistory', icon: <IconReceipt /> },
  { id: 'productsAndPrices', icon: <IconArchive /> },
  { id: 'cashClosing', icon: <IconWallet /> },
  { id: 'settings', icon: <IconSliders /> },
];

// A caixa ATALHOS RÁPIDOS é informativa: as teclas funcionam na tela do caixa.
const QUICK_SHORTCUTS = [
  { key: 'F2', label: 'F2 Buscar Item' },
  { key: 'F4', label: 'F4 Finalizar Venda' },
  { key: 'F8', label: 'F8 Sangria / Suprimento' },
  { key: 'ESC', label: 'ESC Cancelar Item' },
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
        <div className={styles.terminalRow}>
          <span>{session.registerStatus}</span>
          <span className={styles.shift}>{session.shiftLabel}</span>
        </div>
      </div>

      <nav className={styles.nav} aria-label="Menu do caixa">
        <ul className={styles.navList}>
          {NAV_ITEMS.map((item) => {
            const active = item.id === activeSection;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`${styles.navItem}${active ? ` ${styles.active}` : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectSection(item.id)}
                >
                  {item.icon}
                  {SECTION_LABELS[item.id]}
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
