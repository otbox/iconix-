import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useStock } from '../../../application/stock/useStock.js';
import type { StockMovementType } from '../../../domain/stock/stock.types.js';
import { LabelSheet, type ProductLabel } from '../LabelSheet/LabelSheet.js';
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
   * "adjustment" (Ajuste Manual / Balanço, com o Ajuste manual).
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
  /**
   * Recebe o foco ao fechar quando quem abriu não está mais na tela (ou o
   * painel foi aberto por uma tecla, sem botão em foco): o título da página.
   */
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

type DialogWithoutStockProps = Omit<StockMovementDialogProps, 'stock'>;

// Sem o estoque da página, o painel usa o seu, que carrega a cada abertura.
function DialogWithOwnStock(props: DialogWithoutStockProps) {
  const stock = useStock();
  return <StockMovementDialog {...props} stock={stock} />;
}

/**
 * Painel "Nova Entrada & Movimentação" (frame Html → Body do Figma): entrada
 * por NF, devolução, ajuste, quebra e inventário de um produto, gravados pelo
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
  fallbackFocusRef,
}: StockMovementPanelProps) {
  // As etiquetas ficam aqui, fora do diálogo: a impressão acontece depois
  // que ele fecha. A folha é a mesma de Produtos & Preços (LabelSheet), para
  // as duas telas imprimirem a mesma etiqueta.
  const [labels, setLabels] = useState<ProductLabel[] | null>(null);
  // O StrictMode do `pnpm dev` roda o efeito duas vezes: sem isto, a janela
  // de impressão abriria de novo.
  const printedRef = useRef<readonly ProductLabel[] | null>(null);

  // O efeito roda depois que a folha está na página (e o painel já saiu),
  // então a impressão já a encontra. Ao fechar a janela (afterprint), a
  // folha sai. Sem impressora térmica ligada ao ERP, quem imprime é o
  // navegador.
  useEffect(() => {
    if (!labels) return;
    const clearLabels = () => setLabels(null);
    window.addEventListener('afterprint', clearLabels);
    if (printedRef.current !== labels) {
      printedRef.current = labels;
      window.print();
    }
    return () => window.removeEventListener('afterprint', clearLabels);
  }, [labels]);

  const handleSaved = useCallback(
    (saved: StockMovementSaved, labelsToPrint: ProductLabel[] | null) => {
      onSaved(saved);
      if (labelsToPrint) setLabels(labelsToPrint);
    },
    [onSaved],
  );

  const dialogProps: DialogWithoutStockProps = {
    initialOperation: initialOperation ?? TAB_DEFAULT_OPERATION[initialTab],
    initialProductId,
    initialQuantity,
    onClose,
    onSaved: handleSaved,
    fallbackFocusRef,
  };

  return (
    <>
      {open &&
        (stock ? (
          <StockMovementDialog {...dialogProps} stock={stock} />
        ) : (
          <DialogWithOwnStock {...dialogProps} />
        ))}
      {labels && <LabelSheet labels={labels} />}
    </>
  );
}
