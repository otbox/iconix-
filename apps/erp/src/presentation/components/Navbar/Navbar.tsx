import type { Ref } from 'react';
import { SIDEBAR_ID } from '../Sidebar/Sidebar.js';
import styles from './Navbar.module.css';

function IconMenu() {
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
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function IconStore() {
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
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function IconUser() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

type NavbarProps = {
  menuOpen: boolean;
  onMenuClick: () => void;
  /** O AppLayout devolve o foco a este botão quando a gaveta fecha. */
  menuButtonRef: Ref<HTMLButtonElement>;
};

export function Navbar({ menuOpen, onMenuClick, menuButtonRef }: NavbarProps) {
  return (
    <header className={styles.navbar}>
      {/* Só aparece no celular, onde o menu lateral vira gaveta */}
      <button
        ref={menuButtonRef}
        type="button"
        className={styles.menuBtn}
        onClick={onMenuClick}
        aria-label="Abrir menu"
        aria-expanded={menuOpen}
        aria-controls={SIDEBAR_ID}
      >
        <IconMenu />
      </button>

      {/* Esquerda */}
      <div className={styles.left}>
        <div className={styles.storeBlock}>
          <span className={styles.storeIcon}>
            <IconStore />
          </span>
          <span className={styles.storeName}>Loja Principal</span>
        </div>

        <div className={styles.divider} />

        <div className={styles.pendingBlock}>
          <span className={styles.pendingIcon}>
            <IconRefresh />
          </span>
          <span className={styles.pendingText}>Sincronizado</span>
        </div>
      </div>

      {/* Centro — atalhos de teclado */}
      <div className={styles.shortcuts}>
        <div className={styles.shortcut}>
          <span className={styles.shortcutKey}>F2</span>
          <span className={styles.shortcutLabel}>Catálogo</span>
        </div>
        <div className={styles.shortcut}>
          <span className={styles.shortcutKey}>F4</span>
          <span className={styles.shortcutLabel}>Relatórios</span>
        </div>
      </div>

      {/* Direita — operador */}
      <div className={styles.right}>
        <div className={styles.operatorInfo}>
          <span className={styles.operatorName}>Operador Admin</span>
          <span className={styles.operatorId}>Matrícula: #0001</span>
        </div>
        <div className={styles.avatar}>
          <IconUser />
        </div>
      </div>
    </header>
  );
}
