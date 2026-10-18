import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import styles from './RowActionsMenu.module.css';
import { IconMoreVertical } from './StockIcons.js';

type RowActionsMenuProps = {
  productName: string;
  onEdit: () => void;
  onShowMovements: () => void;
  onChangeMinStock: () => void;
};

// Altura aproximada do menu aberto (3 itens), para abrir para cima quando
// não couber embaixo do botão.
const MENU_HEIGHT_ESTIMATE = 136;
const MENU_GAP = 4;

// O "⋮" de cada linha. O Figma não desenha o menu: ficam "Editar produto"
// (o formulário de produto de hoje), "Ver movimentações" e "Alterar
// mínimo" (#184). Segue o padrão
// de botão de menu da WAI-ARIA, como o menu de lojas do topo: setas, Home e
// End andam pelos itens, Esc fecha e devolve o foco ao "⋮", e Tab sai
// fechando. O menu fica fixo na tela, calculado pelo botão, porque o quadro
// da tabela rola de lado e cortaria um menu posicionado dentro dele.
export function RowActionsMenu({
  productName,
  onEdit,
  onShowMovements,
  onChangeMinStock,
}: RowActionsMenuProps) {
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const open = position !== null;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  function openMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    // clientWidth/clientHeight, e não innerWidth/innerHeight: o menu fixo é
    // posicionado sem contar a barra de rolagem da janela.
    const { clientWidth, clientHeight } = document.documentElement;
    const right = clientWidth - rect.right;
    const fitsBelow =
      rect.bottom + MENU_GAP + MENU_HEIGHT_ESTIMATE <= clientHeight;
    setPosition(
      fitsBelow
        ? { top: rect.bottom + MENU_GAP, right }
        : { bottom: clientHeight - rect.top + MENU_GAP, right },
    );
  }

  // Aberto, o foco vai para o primeiro item. Clique fora, rolagem da página
  // e mudança de tamanho da janela fecham: o menu fixo ficaria longe do
  // botão.
  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus({ preventScroll: true });
    const close = () => setPosition(null);
    const handlePointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  function closeAndReturnFocus() {
    setPosition(null);
    buttonRef.current?.focus();
  }

  // O foco volta ao "⋮" antes da ação: o formulário de produto, a lista de
  // movimentações e o diálogo do mínimo guardam o elemento em foco ao abrir, para devolver o foco
  // a ele quando fecharem.
  function choose(action: () => void) {
    closeAndReturnFocus();
    action();
  }

  function focusItem(index: number) {
    const count = itemRefs.current.length;
    itemRefs.current[(index + count) % count]?.focus();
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
        focusItem(itemRefs.current.length - 1);
        break;
      case 'Escape':
        e.preventDefault();
        closeAndReturnFocus();
        break;
    }
  }

  const items = [
    { label: 'Editar produto', action: onEdit },
    { label: 'Ver movimentações', action: onShowMovements },
    { label: 'Alterar mínimo', action: onChangeMinStock },
  ];

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget)) {
          setPosition(null);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-label={`Mais ações de ${productName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? setPosition(null) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        <IconMoreVertical />
      </button>

      {open && (
        <ul
          id={menuId}
          role="menu"
          aria-label={`Ações de ${productName}`}
          className={styles.menu}
          style={position}
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item, index) => (
            <li key={item.label} role="none">
              <button
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={styles.item}
                onClick={() => choose(item.action)}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
