import { type FormEvent, useId, useRef, useState } from 'react';
import {
  INVALID_MIN_STOCK_MESSAGE,
  type UpdateMinStockResult,
} from '../../../application/stock/useStock.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import { Button } from '../../components/Button/Button.js';
import { Dialog } from '../../components/Dialog/Dialog.js';
import styles from './MinStockDialog.module.css';
import { parseMinStock } from './minStockForm.js';
import type { StockRow } from './stockRows.js';

interface MinStockDialogProps {
  row: StockRow;
  saving: boolean;
  onSave: (
    productId: string,
    minStock: number,
  ) => Promise<UpdateMinStockResult>;
  onClose: () => void;
  onSaved: (item: StockItem) => void;
}

// "Alterar mínimo" do ⋮ (task #184). O mínimo é por produto, como o
// StockItem e a coluna Mínimo do Figma (decisão do PO pendente: se virar
// global, o campo sai daqui para a página). O Figma não desenha o diálogo:
// é o Dialog simples, com o valor atual no campo. Erro de validação, de rede
// e de produto excluído aparecem embaixo do campo, e o mínimo anterior
// continua até a gravação dar certo.
export function MinStockDialog({
  row,
  saving,
  onSave,
  onClose,
  onSaved,
}: MinStockDialogProps) {
  const { product, stock } = row;
  const [text, setText] = useState(String(stock.minStock));
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const inputId = useId();
  const errorId = useId();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const minStock = parseMinStock(text);
    if (minStock === null) {
      setError(INVALID_MIN_STOCK_MESSAGE);
      inputRef.current?.focus();
      return;
    }
    const result = await onSave(product.id, minStock);
    if (result.status === 'saved') {
      onSaved(result.item);
      return;
    }
    setError(result.message);
    inputRef.current?.focus();
  }

  return (
    <Dialog
      title="Alterar mínimo"
      description={product.name}
      onClose={onClose}
      busy={saving}
      initialFocusRef={inputRef}
      footer={
        <>
          <Button
            variant="outline"
            aria-disabled={saving}
            onClick={() => !saving && onClose()}
          >
            Cancelar
          </Button>
          <Button type="submit" form={formId} aria-disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar mínimo'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className={styles.form}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className={styles.field}>
          <label htmlFor={inputId} className={styles.label}>
            Mínimo ({stock.unit})
          </label>
          <input
            ref={inputRef}
            id={inputId}
            className={styles.input}
            inputMode="numeric"
            autoComplete="off"
            value={text}
            readOnly={saving}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
          />
          {error && (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>
        <p className={styles.hint}>
          Estoque atual: {stock.currentStock} {stock.unit}. Abaixo do mínimo, o
          produto entra nos críticos.
        </p>
      </form>
    </Dialog>
  );
}
