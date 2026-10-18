import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import styles from './ActionMenu.module.css';

export interface ActionMenuItem {
  id: string;
  label: string;
  /** Recebe o botão do menu, para quem abre um diálogo devolver o foco a ele. */
  onSelect?: (trigger: HTMLButtonElement) => void;
  /** Ação que ainda não existe: aparece apagada, com a dica ao lado. */
  disabledHint?: string;
  tone?: 'danger';
  icon?: ReactNode;
}

export interface ActionMenuHandle {
  /** Abre o menu com o foco no primeiro item (a tecla F7, por exemplo). */
  open: () => void;
}

interface ActionMenuProps {
  /** Nome do menu para o leitor de tela: "Ações de Pilha AA". */
  menuLabel: string;
  items: ActionMenuItem[];
  /** Conteúdo do botão que abre o menu. */
  children: ReactNode;
  buttonClassName: string;
  /** Nome do botão quando ele só tem ícone (o ⋮ da linha). */
  buttonLabel?: string;
  buttonTitle?: string;
  shortcut?: string;
  /** De que lado do botão o menu se alinha. */
  align?: 'start' | 'end';
  ref?: Ref<ActionMenuHandle>;
}

const MENU_GAP_PX = 4;

// Menu de ações de um botão (o ⋮ da linha e o "Importar / Exportar"), no
// padrão de botão de menu da WAI-ARIA, como o menu da conta no topo: setas,
// Home e End andam pelos itens, Enter ou Espaço escolhe, Esc fecha e devolve
// o foco ao botão, e Tab ou um clique fora fecham. O menu fica em posição
// fixa, calculada pelo botão: a tabela rola de lado dentro do quadro, e um
// menu dentro dela seria cortado na última linha.
export function ActionMenu({
  menuLabel,
  items,
  children,
  buttonClassName,
  buttonLabel,
  buttonTitle,
  shortcut,
  align = 'start',
  ref,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  useImperativeHandle(ref, () => ({ open: () => setOpen(true) }), []);

  function focusItem(index: number) {
    const count = items.length;
    itemRefs.current[(index + count) % count]?.focus();
  }

  function closeAndReturnFocus() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  // Embaixo do botão; sem espaço até o fim da tela, em cima dele.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !menuRef.current) return;
    const button = buttonRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current.offsetHeight;
    const fitsBelow =
      button.bottom + MENU_GAP_PX + menuHeight <= window.innerHeight;
    setPosition({
      top: fitsBelow
        ? button.bottom + MENU_GAP_PX
        : Math.max(MENU_GAP_PX, button.top - MENU_GAP_PX - menuHeight),
      ...(align === 'end'
        ? { right: Math.max(0, window.innerWidth - button.right) }
        : { left: button.left }),
    });
  }, [open, align]);

  // Aberto, o foco vai para o primeiro item. Rolar a tela ou mudar o tamanho
  // da janela fecha o menu, que ficaria longe do botão.
  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus({ preventScroll: true });
    const close = () => setOpen(false);
    const handlePointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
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
        focusItem(items.length - 1);
        break;
      case 'Escape':
        // Só o menu fecha: um diálogo aberto atrás dele continua aberto.
        e.preventDefault();
        e.stopPropagation();
        closeAndReturnFocus();
        break;
    }
  }

  // O foco volta ao botão antes da ação: um diálogo aberto por ela (Editar,
  // Excluir) guarda o botão como o lugar para onde devolver o foco ao fechar.
  function choose(item: ActionMenuItem) {
    if (item.disabledHint || !item.onSelect) return;
    closeAndReturnFocus();
    if (buttonRef.current) item.onSelect(buttonRef.current);
  }

  return (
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
        className={buttonClassName}
        aria-label={buttonLabel}
        title={buttonTitle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-keyshortcuts={shortcut}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleButtonKeyDown}
      >
        {children}
      </button>

      {open && (
        <ul
          ref={menuRef}
          id={menuId}
          className={styles.menu}
          style={position}
          role="menu"
          aria-label={menuLabel}
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item, index) => (
            <li key={item.id} role="none">
              <button
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                // aria-disabled, e não disabled: o item continua na
                // navegação pelas setas, e o leitor de tela lê o "Em breve".
                aria-disabled={item.disabledHint ? true : undefined}
                className={`${styles.item}${item.tone === 'danger' ? ` ${styles.danger}` : ''}`}
                onClick={() => choose(item)}
              >
                {item.icon && (
                  <span className={styles.icon} aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span className={styles.label}>{item.label}</span>
                {item.disabledHint && (
                  <span className={styles.hint}>{item.disabledHint}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
