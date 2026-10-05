// Pedido de abertura do painel "Nova Entrada & Movimentação" (task #134).
// Os botões e as teclas que registram movimentação na tela de Estoque não
// abrem o painel direto: montam um pedido aqui e o entregam à função
// openMovementPanel da StockPage, o único ponto de ligação com o painel.
import type {
  StockItem,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';
import { getQuantityToIdeal } from '../../../domain/stock/stockRules.js';

/** As duas abas do painel: "Entrada por NF/Compra" e "Ajuste Manual / Balanço". */
export type MovementPanelTab = 'entry' | 'adjustment';

export interface MovementPanelRequest {
  tab: MovementPanelTab;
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
    tab: 'entry',
    operation: 'purchase',
    productId: null,
    quantity: null,
  };
}

/** "Repor" da linha crítica: compra até o ideal (+56 un na Pilha AA). */
export function restockRequest(stock: StockItem): MovementPanelRequest {
  return {
    tab: 'entry',
    operation: 'purchase',
    productId: stock.productId,
    quantity: getQuantityToIdeal(stock),
  };
}

/** "+ Entrada" das outras linhas. */
export function entryRequest(productId: string): MovementPanelRequest {
  return { tab: 'entry', operation: 'purchase', productId, quantity: null };
}

/** "Ajuste" de cada linha. */
export function adjustmentRequest(productId: string): MovementPanelRequest {
  return {
    tab: 'adjustment',
    operation: 'adjustment',
    productId,
    quantity: null,
  };
}

/** "Balanço" e F8: inventário, sem produto escolhido. */
export function inventoryRequest(): MovementPanelRequest {
  return {
    tab: 'adjustment',
    operation: 'inventory',
    productId: null,
    quantity: null,
  };
}

/** O que o pedido faria, para o aviso "Em breve" enquanto o painel não entra. */
export function describeMovementRequest(
  request: MovementPanelRequest,
  productName: string | null,
): string {
  if (request.operation === 'inventory') return 'Balanço (Inventário Geral)';
  if (!productName) return 'Nova Entrada / Ajuste';
  if (request.operation === 'adjustment') return `Ajuste de ${productName}`;
  if (request.quantity) {
    return `Repor ${productName} com +${request.quantity} até o ideal`;
  }
  return `Entrada de ${productName}`;
}
