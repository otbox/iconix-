import { useEffect, useId, useRef } from 'react';
import { useDeleteProduct } from '../../../application/product/useDeleteProduct.js';
import type { Product } from '../../../domain/product/product.types.js';
import styles from './DeleteProductDialog.module.css';

interface DeleteProductDialogProps {
  product: Product;
  onCancel: () => void;
  onDeleted: () => void;
}

export function DeleteProductDialog({
  product,
  onCancel,
  onDeleted,
}: DeleteProductDialogProps) {
  const { remove, loading, error } = useDeleteProduct();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // A exclusão não tem volta: o foco começa no "Cancelar", para um Enter
  // distraído não apagar o produto.
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  // Com a requisição em andamento, o Esc não fecha: o produto pode já ter
  // sido apagado no backend e a tela precisa esperar a resposta.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [loading, onCancel]);

  // Mantém o Tab dentro da caixa enquanto ela estiver aberta (aria-modal).
  function handleTab(e: React.KeyboardEvent) {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const buttons = dialogRef.current.querySelectorAll('button');
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function handleConfirm() {
    if (loading) return;
    if (await remove(product.id)) onDeleted();
  }

  function handleCancel() {
    if (!loading) onCancel();
  }

  return (
    <div
      className={styles.overlay}
      onClick={(e) => e.target === e.currentTarget && handleCancel()}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleTab}
      >
        <div className={styles.header}>
          <span className={styles.icon} aria-hidden="true">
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
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6M14 11v6M9 6V4h6v2" />
            </svg>
          </span>
          <div className={styles.headerText}>
            <h2 className={styles.title} id={titleId}>
              Excluir “{product.name}”?
            </h2>
            <p className={styles.description} id={descriptionId}>
              O produto e a foto serão apagados de vez. Essa ação não pode ser
              desfeita.
            </p>
          </div>
        </div>

        {/* Alternativa sem perda: o produto continua no ERP, só sai da loja
            pela chave "Aparece no catálogo" da edição. Produto já oculto não
            precisa da dica. */}
        {product.isActiveInCatalog && (
          <p className={styles.hint}>
            Quer só tirar o produto da loja? Edite o produto e desligue{' '}
            <strong>Aparece no catálogo</strong>. Ele fica guardado e pode
            voltar quando quiser.
          </p>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {/* aria-disabled em vez de disabled: o botão continua focável enquanto
            exclui, então o foco não se perde se a requisição falhar. */}
        <div className={styles.footer}>
          <button
            ref={cancelRef}
            type="button"
            className={styles.cancelBtn}
            aria-disabled={loading}
            onClick={handleCancel}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={styles.confirmBtn}
            aria-disabled={loading}
            onClick={handleConfirm}
          >
            {loading ? 'Excluindo...' : 'Excluir produto'}
          </button>
        </div>
      </div>
    </div>
  );
}
