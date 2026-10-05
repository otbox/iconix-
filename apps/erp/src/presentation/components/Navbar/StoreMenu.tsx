import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import type { Store } from '../../../domain/session/session.types.js';
import styles from './StoreMenu.module.css';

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
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9h18v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
      <path d="M5 13v8h14v-8" />
      <path d="M10 21v-4h4v4" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

type StoreMenuProps = {
  stores: Store[];
  current: Store;
  onSelect: (id: string) => void;
};

// Chip "Loja Principal - Centro" do topo, com o menu das lojas. Segue o
// padrão de botão de menu da WAI-ARIA: setas, Home e End andam pelas lojas,
// Enter ou Espaço escolhe, Esc fecha e devolve o foco ao chip, e Tab sai do
// menu fechando-o. Por enquanto a troca é só visual (veja sessionApi.ts).
export function StoreMenu({ stores, current, onSelect }: StoreMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  function focusItem(index: number) {
    const count = stores.length;
    itemRefs.current[(index + count) % count]?.focus();
  }

  function closeAndReturnFocus() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  // Aberto, o foco vai para a loja atual; um clique fora fecha sem roubar o
  // foco de onde a pessoa clicou.
  useEffect(() => {
    if (!open) return;
    rootRef.current
      ?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      ?.focus();
    const handlePointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function handleButtonKeyDown(e: ReactKeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  }

  function handleMenuKeyDown(e: ReactKeyboardEvent) {
    const index = itemRefs.current.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focusItem(index + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focusItem(index - 1);
        break;
      case 'Home':
        e.preventDefault();
        focusItem(0);
        break;
      case 'End':
        e.preventDefault();
        focusItem(stores.length - 1);
        break;
      case 'Escape':
        e.preventDefault();
        closeAndReturnFocus();
        break;
    }
  }

  return (
    // O foco saindo do menu (Tab, F2, clique em outro campo) também fecha.
    <div
      ref={rootRef}
      className={styles.root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.chip}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleButtonKeyDown}
      >
        <span className={styles.icon} aria-hidden="true">
          <IconStore />
        </span>
        <span className={styles.name}>{current.name}</span>
      </button>

      {open && (
        <ul
          id={menuId}
          className={styles.menu}
          role="menu"
          aria-label="Lojas"
          onKeyDown={handleMenuKeyDown}
        >
          {stores.map((store, index) => {
            const selected = store.id === current.id;
            return (
              <li key={store.id} role="none">
                <button
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  tabIndex={-1}
                  className={styles.item}
                  onClick={() => {
                    onSelect(store.id);
                    closeAndReturnFocus();
                  }}
                >
                  <span className={styles.check} aria-hidden="true">
                    {selected && <IconCheck />}
                  </span>
                  {store.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
