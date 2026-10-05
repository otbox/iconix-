import { useCallback, useState } from 'react';
import { useStock } from '../../../application/stock/useStock.js';
import type { StockMovementType } from '../../../domain/stock/stock.types.js';
import { ShelfLabelSheet, type ShelfLabel } from './ShelfLabelSheet.js';
import {
  StockMovementDialog,
  type StockMovementDialogProps,
  type StockState,
} from './StockMovementDialog.js';
import {
  TAB_DEFAULT_OPERATION,
  type StockMovementSaved,
  type StockPanelTab,
} from './stockMovementForm.js';

export type { StockMovementSaved, StockPanelTab, StockState };

export interface StockMovementPanelProps {
  open: boolean;
  /**
   * Aba ao abrir: "entry" (Entrada por NF/Compra, com Compra com NF-e) ou
   * "adjustment" (Ajuste Manual / Balanço, com Ajuste / Quebra).
   */
  initialTab?: StockPanelTab;
  /**
   * Operação ao abrir, quando não é a padrão da aba: o "Balanço" e o F8
   * abrem em "inventory" (Inventário Geral). Quando vem, decide a aba.
   */
  initialOperation?: StockMovementType;
  /** Produto já escolhido ("Repor", "+ Entrada", "Ajuste"). */
  initialProductId?: string | null;
  /** Quantidade já preenchida: o "+56 un" do "Repor". Sem ela, 1. */
  initialQuantity?: number | null;
  /**
   * O useStock() da página. Com ele, a linha e os cards da página mudam na
   * hora em que o painel grava; sem ele, o painel carrega o estoque sozinho
   * e a página atualiza o dela no onSaved.
   */
  stock?: StockState;
  onClose: () => void;
  /** Depois de gravar e antes de fechar. A página mostra o saved.message. */
  onSaved: (saved: StockMovementSaved) => void;
}

type DialogWithoutStockProps = Omit<StockMovementDialogProps, 'stock'>;

// Sem o estoque da página, o painel usa o seu, que carrega a cada abertura.
function DialogWithOwnStock(props: DialogWithoutStockProps) {
  const stock = useStock();
  return <StockMovementDialog {...props} stock={stock} />;
}

/**
 * Painel "Nova Entrada & Movimentação" (frame Html → Body do Figma): entrada
 * por NF, devolução, ajuste/quebra e inventário de um produto, gravados pelo
 * useStock. A tela de Estoque abre o painel pelos botões "Nova Entrada /
 * Ajuste", "Repor", "+ Entrada", "Ajuste" e "Balanço" e pelas teclas F6 e F8.
 */
export function StockMovementPanel({
  open,
  initialTab = 'entry',
  initialOperation,
  initialProductId = null,
  initialQuantity = null,
  stock,
  onClose,
  onSaved,
}: StockMovementPanelProps) {
  // As etiquetas ficam aqui, fora do diálogo: a impressão acontece depois
  // que ele fecha.
  const [labels, setLabels] = useState<ShelfLabel[] | null>(null);

  const handleSaved = useCallback(
    (saved: StockMovementSaved, labelsToPrint: ShelfLabel[] | null) => {
      onSaved(saved);
      if (labelsToPrint) setLabels(labelsToPrint);
    },
    [onSaved],
  );
  const clearLabels = useCallback(() => setLabels(null), []);

  const dialogProps: DialogWithoutStockProps = {
    initialOperation: initialOperation ?? TAB_DEFAULT_OPERATION[initialTab],
    initialProductId,
    initialQuantity,
    onClose,
    onSaved: handleSaved,
  };

  return (
    <>
      {open &&
        (stock ? (
          <StockMovementDialog {...dialogProps} stock={stock} />
        ) : (
          <DialogWithOwnStock {...dialogProps} />
        ))}
      {labels && <ShelfLabelSheet labels={labels} onPrinted={clearLabels} />}
    </>
  );
}
