import { type ReactNode, useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import type { CashSession } from '../../../domain/session/session.types.js';
import { describeCashSessionStatus } from '../../../domain/session/sessionLabels.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js';
import { Kbd } from '../Kbd/Kbd.js';
import styles from './Sidebar.module.css';
import {
  IconArchive,
  IconCart,
  IconCashRegister,
  IconClose,
  IconReceipt,
  IconSliders,
  IconWallet,
  IconWarehouse,
} from './SidebarIcons.js';

// Liga o botão de menu da Navbar (aria-controls) a esta gaveta.
export const SIDEBAR_ID = 'app-sidebar';

// Itens na ordem do menu do Figma. Caixa PDV, Histórico de Vendas,
// Gestão & Estoque, Fechamento de Caixa e Configurações abrem, por enquanto,
// a página "Em construção".
const NAV_ITEMS: { to: string; label: string; icon: ReactNode }[] = [
  { to: ROUTE_PATHS.pointOfSale, label: 'Caixa PDV', icon: <IconCart /> },
  {
    to: ROUTE_PATHS.salesHistory,
    label: 'Histórico de Vendas',
    icon: <IconReceipt />,
  },
  {
    to: ROUTE_PATHS.products,
    label: 'Produtos & Preços',
    icon: <IconArchive />,
  },
  { to: ROUTE_PATHS.stock, label: 'Gestão & Estoque', icon: <IconWarehouse /> },
  {
    to: ROUTE_PATHS.cashRegister,
    label: 'Fechamento de Caixa',
    icon: <IconWallet />,
  },
  { to: ROUTE_PATHS.settings, label: 'Configurações', icon: <IconSliders /> },
];

// Os atalhos do caixa, como no Figma. No ERP a caixa é só informativa: cada
// página tem a sua barra de atalhos (o F8 de Produtos imprime etiquetas, por
// exemplo).
const QUICK_SHORTCUTS = [
  { key: 'F2', label: 'Buscar Item' },
  { key: 'F4', label: 'Finalizar Venda' },
  { key: 'F8', label: 'Sangria / Suprimento' },
  { key: 'ESC', label: 'Cancelar Item' },
];

type SidebarProps = {
  /** Só tem efeito no celular, onde o menu é uma gaveta; no computador ele fica sempre visível. */
  open: boolean;
  onClose: () => void;
  // null enquanto a sessão carrega ou se o backend falhar.
  cashSession: CashSession | null;
};

export function Sidebar({ open, onClose, cashSession }: SidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const online = useOnlineStatus();

  // Aberta, a gaveta se comporta como um diálogo: o foco entra nela e o Esc
  // fecha. Devolver o foco ao botão de menu fica com o AppLayout, que é
  // quem conhece esse botão.
  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      )}
      {/* data-modal-layer: com a gaveta aberta, os atalhos de teclado da
          página ficam quietos, como com um diálogo aberto. */}
      <aside
        id={SIDEBAR_ID}
        className={`${styles.sidebar}${open ? ` ${styles.open}` : ''}`}
        aria-label="Menu"
        data-modal-layer={open ? '' : undefined}
      >
        <div className={styles.logoArea}>
          <span className={styles.logoIcon} aria-hidden="true">
            <IconCashRegister />
          </span>
          <div className={styles.logoText}>
            <span className={styles.logoName}>Loja ES</span>
            <span className={styles.logoSub}>Frente de Caixa</span>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Fechar menu"
          >
            <IconClose />
          </button>
        </div>

        <div className={styles.terminal}>
          <div className={styles.terminalRow}>
            <span className={styles.terminalName}>
              {cashSession ? `Terminal #${cashSession.terminal}` : 'Terminal'}
            </span>
            {/* Anuncia quando a conexão cai ou volta. */}
            <span className={styles.connection} role="status">
              <span
                className={`${styles.connectionDot}${online ? '' : ` ${styles.offline}`}`}
                aria-hidden="true"
              />
              {online ? 'Online' : 'Offline'}
            </span>
          </div>
          {cashSession && (
            <div className={styles.terminalRow}>
              <span className={styles.cashStatus}>
                {describeCashSessionStatus(cashSession.status)}
              </span>
              <span className={styles.shift}>Turno {cashSession.shift}</span>
            </div>
          )}
        </div>

        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `${styles.navItem}${isActive ? ` ${styles.active}` : ''}`
              }
            >
              <span className={styles.navItemIcon} aria-hidden="true">
                {icon}
              </span>
              {label}
            </NavLink>
          ))}
        </nav>

        <section
          className={styles.shortcuts}
          aria-labelledby="sidebar-shortcuts-title"
        >
          <h2 id="sidebar-shortcuts-title" className={styles.shortcutsTitle}>
            Atalhos rápidos
          </h2>
          <ul className={styles.shortcutsList}>
            {QUICK_SHORTCUTS.map(({ key, label }) => (
              <li key={key} className={styles.shortcutItem}>
                <span>
                  {key} {label}
                </span>
                {/* A tecla já está no texto; o chip é só visual. */}
                <span aria-hidden="true">
                  <Kbd tone="subtle">{key}</Kbd>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </>
  );
}
