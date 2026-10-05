import { useEffect, useRef } from 'react';
import styles from './DiscardConfirmDialog.module.css';

interface DiscardConfirmDialogProps {
  // A foto é o que mais custa refazer: o aviso diz quando ela vai junto.
  hasPhoto: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}

// Pergunta, por cima do formulário de cadastro, se a pessoa quer mesmo
// fechar e perder o que preencheu. O Esc é tratado pelo ProductModal, que
// já escuta o teclado.
export function DiscardConfirmDialog({
  hasPhoto,
  onKeepEditing,
  onDiscard,
}: DiscardConfirmDialogProps) {
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const discardRef = useRef<HTMLButtonElement>(null);

  // O foco começa na opção que não perde nada: um Enter apressado não
  // apaga o cadastro.
  useEffect(() => {
    keepEditingRef.current?.focus();
  }, []);

  // O Tab circula entre os dois botões, sem cair na página escondida atrás.
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const next =
      document.activeElement === keepEditingRef.current
        ? discardRef.current
        : keepEditingRef.current;
    next?.focus();
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => e.target === e.currentTarget && onKeepEditing()}
    >
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="discard-confirm-title"
        aria-describedby="discard-confirm-description"
        onKeyDown={handleKeyDown}
      >
        <h2 id="discard-confirm-title" className={styles.title}>
          Descartar o cadastro?
        </h2>
        <p id="discard-confirm-description" className={styles.description}>
          {hasPhoto
            ? 'Os dados preenchidos e a foto do produto serão perdidos.'
            : 'Os dados preenchidos serão perdidos.'}
        </p>
        <div className={styles.actions}>
          <button
            ref={keepEditingRef}
            type="button"
            className={styles.keepEditingBtn}
            onClick={onKeepEditing}
          >
            Continuar editando
          </button>
          <button
            ref={discardRef}
            type="button"
            className={styles.discardBtn}
            onClick={onDiscard}
          >
            Descartar
          </button>
        </div>
      </div>
    </div>
  );
}
