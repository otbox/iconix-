import { type Ref, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import type {
  Store,
  WorkSession,
} from '../../../domain/session/session.types.js';
import { describePendingSales } from '../../../domain/session/sessionLabels.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { useShortcuts } from '../../hooks/useShortcuts.js';
import { Kbd } from '../Kbd/Kbd.js';
import { SIDEBAR_ID } from '../Sidebar/Sidebar.js';
import styles from './Navbar.module.css';
import { focusPageSearch, focusPageSearchWhenReady } from './pageSearch.js';
import { StoreMenu } from './StoreMenu.js';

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

function IconSync() {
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
  // null enquanto a sessão carrega ou se o backend falhar: loja, pendências
  // e operador só aparecem com ela.
  session: WorkSession | null;
  currentStore: Store | null;
  onSelectStore: (id: string) => void;
};

export function Navbar({
  menuOpen,
  onMenuClick,
  menuButtonRef,
  session,
  currentStore,
  onSelectStore,
}: NavbarProps) {
  const navigate = useNavigate();
  const cancelPendingFocus = useRef<(() => void) | null>(null);

  // "F2 Catálogo": vai para a busca da página; numa página sem busca, abre
  // Produtos & Preços e põe o foco na busca de lá.
  const openCatalog = useCallback(() => {
    cancelPendingFocus.current?.();
    if (focusPageSearch()) return;
    navigate(ROUTE_PATHS.products);
    cancelPendingFocus.current = focusPageSearchWhenReady();
  }, [navigate]);

  useEffect(() => () => cancelPendingFocus.current?.(), []);

  useShortcuts({ F2: openCatalog });

  const cashSession = session?.cashSession;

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

      <div className={styles.left}>
        {session && currentStore && (
          <StoreMenu
            stores={session.stores}
            current={currentStore}
            onSelect={onSelectStore}
          />
        )}
        {cashSession && (
          <span className={styles.pending}>
            <span className={styles.pendingIcon} aria-hidden="true">
              <IconSync />
            </span>
            {describePendingSales(cashSession.pendingSales)}
            <span className={styles.pendingDot} aria-hidden="true" />
          </span>
        )}
      </div>

      <div className={styles.shortcuts}>
        <button
          type="button"
          className={styles.shortcutBtn}
          aria-keyshortcuts="F2"
          onClick={openCatalog}
        >
          <Kbd tone="accent" label="Catálogo">
            F2
          </Kbd>
        </button>
        {/* O pagamento é do caixa do PDV: no ERP o chip só informa. */}
        <Kbd
          tone="accent"
          className={styles.paymentChip}
          label={
            <>
              Pagamento
              <span className="visually-hidden">, no caixa do PDV</span>
            </>
          }
        >
          F4
        </Kbd>
      </div>

      <div className={styles.operator}>
        {session && (
          <div className={styles.operatorInfo}>
            <span className={styles.operatorName}>
              Operador {session.operator.name}
            </span>
            <span className={styles.operatorId}>
              Matrícula: #{session.operator.registration}
            </span>
          </div>
        )}
        <span className={styles.avatar} aria-hidden="true">
          <IconUser />
        </span>
      </div>
    </header>
  );
}
