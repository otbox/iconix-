import {
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
} from 'react';
import styles from './Dialog.module.css';

type DialogProps = {
  open: boolean;
  /** Chamado quando o cliente fecha pelo Esc ou tocando fora da caixa. */
  onClose: () => void;
  /** Nome que o leitor de tela anuncia ao abrir (ex.: "Foto ampliada"). */
  label: string;
  /**
   * Para onde o foco volta ao fechar. Sem ele, volta para o elemento que
   * tinha o foco ao abrir. Passe o botão que abre a caixa: no Safari, tocar
   * num botão não dá foco a ele.
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /**
   * "sheet": folha presa ao rodapé, com os cantos de cima arredondados e a
   * página atrás desfocada (folha "Iniciar Atendimento" do Figma). O recuo
   * vai num elemento de dentro, como nos outros usos.
   */
  variant?: 'default' | 'sheet';
  /** Visual de cada uso (tela cheia, conteúdo da folha...). */
  className?: string;
  children: ReactNode;
};

// Caixa modal sobre a página, com o <dialog> nativo aberto por showModal():
// o navegador deixa o resto da página inerte (o Tab fica preso na caixa),
// coloca o foco no primeiro controle e fecha com o Esc. Ao fechar, o foco
// volta para o botão que abriu a caixa.
export function Dialog({
  open,
  onClose,
  label,
  returnFocusRef,
  variant = 'default',
  className,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    // Guardado antes do showModal(), que leva o foco para dentro da caixa.
    const returnFocusTarget =
      returnFocusRef?.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
      returnFocusTarget?.focus();
    };
  }, [open, returnFocusRef]);

  // O "close" chega depois que a caixa fecha. Pelo Esc ou pelo toque fora,
  // quem usa precisa saber (onClose). Pelo close() do efeito acima, não: quem
  // usa já passou open para false, ou a caixa já abriu de novo (dialog.open),
  // e o aviso fecharia a caixa aberta.
  function handleClose() {
    if (open && !dialogRef.current?.open) onClose();
  }

  // Um toque no fundo escurecido cai no próprio <dialog>, e não no conteúdo.
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  const dialogClassName = [
    styles.dialog,
    variant === 'sheet' && styles.sheet,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={dialogClassName}
      onClose={handleClose}
      onClick={handleClick}
    >
      {children}
    </dialog>
  );
}
