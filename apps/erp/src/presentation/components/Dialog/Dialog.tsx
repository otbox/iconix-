import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { keepTabInside } from '../ProductModal/keepTabInside.js';
import styles from './Dialog.module.css';

interface DialogProps {
  title: string;
  /** Texto curto embaixo do título, lido junto com ele. */
  description?: ReactNode;
  onClose: () => void;
  /** Durante um envio, Esc e o fundo não fecham. */
  busy?: boolean;
  /** Onde o foco começa; sem ele, no próprio diálogo. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  footer: ReactNode;
}

// Diálogo simples das ações que o Figma não desenha (reajuste em lote,
// categorias e mínimo de estoque), com o mesmo comportamento do formulário
// de produto:
// aria-modal, Tab preso dentro, Esc e o fundo fecham, e o foco volta para o
// botão que abriu. Como na confirmação de exclusão, não há ✕: o rodapé
// sempre tem "Cancelar" ou "Fechar".
export function Dialog({
  title,
  description,
  onClose,
  busy = false,
  initialFocusRef,
  children,
  footer,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  // Quem abriu, guardado na primeira renderização, antes de o foco entrar no
  // diálogo (no efeito, o StrictMode guardaria o próprio diálogo).
  const [trigger] = useState(() => document.activeElement);
  // Só o de quando abriu: o conteúdo pode mudar depois (o resultado do
  // reajuste troca o formulário), sem o foco pular.
  const [initialFocus] = useState(() => initialFocusRef);

  useEffect(() => {
    (initialFocus?.current ?? dialogRef.current)?.focus();
    return () => {
      const focusWasLost =
        !document.activeElement || document.activeElement === document.body;
      if (focusWasLost && trigger instanceof HTMLElement) trigger.focus();
    };
  }, [initialFocus, trigger]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [busy, onClose]);

  return (
    <div
      className={styles.overlay}
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={(e) =>
          dialogRef.current && keepTabInside(e, dialogRef.current)
        }
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className={styles.description}>
              {description}
            </p>
          )}
        </div>
        <div className={styles.body}>{children}</div>
        <div className={styles.footer}>{footer}</div>
      </div>
    </div>
  );
}
