import { type ReactNode, useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import styles from './Sidebar.module.css';
import {
  IconArchive,
  IconClose,
  IconHistory,
  IconHome,
  IconNotebook,
  IconStorefront,
  IconWarehouse,
} from './SidebarIcons.js';

// Liga o botão de menu da Navbar (aria-controls) a esta gaveta.
export const SIDEBAR_ID = 'app-sidebar';

// Só as telas de gestão da loja. O menu do Figma veio da moldura do caixa
// (Caixa PDV, Fechamento de Caixa); o caixa é o app PDV. O Histórico de
// Vendas voltou como leitura de gestão (US-13), e o Início é o painel de
// vendas (US-11). Configurações volta ao menu quando tiver tela.
const NAV_ITEMS: { to: string; label: string; icon: ReactNode }[] = [
  { to: ROUTE_PATHS.home, label: 'Início', icon: <IconHome /> },
  {
    to: ROUTE_PATHS.products,
    label: 'Produtos & Preços',
    icon: <IconArchive />,
  },
  { to: ROUTE_PATHS.stock, label: 'Gestão & Estoque', icon: <IconWarehouse /> },
  {
    to: ROUTE_PATHS.salesHistory,
    label: 'Histórico de Vendas',
    icon: <IconHistory />,
  },
  { to: ROUTE_PATHS.fiado, label: 'Fiado', icon: <IconNotebook /> },
];

type SidebarProps = {
  /** Só tem efeito no celular, onde o menu é uma gaveta; no computador ele fica sempre visível. */
  open: boolean;
  onClose: () => void;
};

export function Sidebar({ open, onClose }: SidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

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
            <IconStorefront />
          </span>
          <div className={styles.logoText}>
            <span className={styles.logoName}>Loja ES</span>
            <span className={styles.logoSub}>Gestão da loja</span>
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

        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              // O Início é "/": sem end, ficaria marcado em todas as telas.
              end={to === ROUTE_PATHS.home}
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
      </aside>
    </>
  );
}
