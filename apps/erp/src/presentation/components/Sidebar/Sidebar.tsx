import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import styles from './Sidebar.module.css';

// Liga o botão de menu da Navbar (aria-controls) a esta gaveta.
export const SIDEBAR_ID = 'app-sidebar';

function IconMonitor() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

function IconBox() {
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
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    </svg>
  );
}

function IconCashRegister() {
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
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M7 8h10M7 12h4" />
      <circle cx="16" cy="14" r="2" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

type NavItemProps = {
  to: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
};

function NavItem({ to, icon, label, onClick }: NavItemProps) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `${styles.navItem}${isActive ? ` ${styles.active}` : ''}`
      }
    >
      <span className={styles.navItemIcon}>{icon}</span>
      {label}
    </NavLink>
  );
}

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
      <aside
        id={SIDEBAR_ID}
        className={`${styles.sidebar}${open ? ` ${styles.open}` : ''}`}
        aria-label="Menu"
      >
        <div className={styles.logoArea}>
          <div className={styles.logoIcon}>
            <IconMonitor />
          </div>
          <div className={styles.logoText}>
            <span className={styles.logoName}>Iconix</span>
            <span className={styles.logoSub}>Painel Admin</span>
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

        <div className={styles.storeInfo}>
          <div className={styles.storeInfoRow}>
            <span className={styles.storeInfoLabel}>Loja Principal</span>
            <span className={styles.storeInfoBadge}>
              <span className={styles.statusDot} />
              Online
            </span>
          </div>
          <div className={styles.storeInfoRow}>
            <span className={styles.storeInfoLabel} style={{ opacity: 0.6 }}>
              ERP v1.0
            </span>
            <span className={styles.storeInfoBadge} style={{ opacity: 0.6 }}>
              Turno 01
            </span>
          </div>
        </div>

        <nav className={styles.nav}>
          <NavItem
            to={ROUTE_PATHS.products}
            icon={<IconBox />}
            label="Produtos &amp; Preços"
            onClick={onClose}
          />
          <NavItem
            to={ROUTE_PATHS.cashRegister}
            icon={<IconCashRegister />}
            label="Fechamento de Caixa"
            onClick={onClose}
          />
        </nav>

        <div className={styles.footer}>
          <div className={styles.footerAvatar}>A</div>
          <div className={styles.footerInfo}>
            <span className={styles.footerName}>Administrador</span>
            <span className={styles.footerRole}>Admin</span>
          </div>
        </div>
      </aside>
    </>
  );
}
