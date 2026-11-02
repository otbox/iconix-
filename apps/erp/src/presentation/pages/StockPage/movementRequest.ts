// Pedido de abertura do painel "Nova Entrada & Movimentação" (task #134).
// Os botões e as teclas que registram movimentação na tela de Estoque não
// abrem o painel direto: montam um pedido aqui e o entregam à função
// openMovementPanel da StockPage, o único ponto de ligação com o painel.
import type {
  StockItem,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';
import { getQuantityToIdeal } from '../../../domain/stock/stockRules.js';

export interface MovementPanelRequest {
  /** Tipo de Operação já escolhido no painel. */
  operation: StockMovementType;
  /** Produto já escolhido; null abre o painel com o campo do código vazio. */
  productId: string | null;
  /** Quantidade já preenchida: no "Repor", o que falta até o ideal. */
  quantity: number | null;
}

/** "Nova Entrada / Ajuste" e F6: o painel abre sem produto. */
export function newMovementRequest(): MovementPanelRequest {
  return {
    operation: 'purchase',
    productId: null,
    quantity: null,
  };
}

/** "Repor" da linha crítica: compra até o ideal (+56 un na Pilha AA). */
export function restockRequest(stock: StockItem): MovementPanelRequest {
  return {
    operation: 'purchase',
    productId: stock.productId,
    quantity: getQuantityToIdeal(stock),
  };
}

/** "Movimentar" das outras linhas: abre na compra, e as abas trocam o tipo. */
export function productMovementRequest(
  productId: string,
): MovementPanelRequest {
  return { operation: 'purchase', productId, quantity: null };
}

/** "Balanço" e F8: inventário, sem produto escolhido. */
export function inventoryRequest(): MovementPanelRequest {
  return {
    operation: 'inventory',
    productId: null,
    quantity: null,
  };
}
