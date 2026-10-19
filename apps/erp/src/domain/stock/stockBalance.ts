import type { StockMovement } from './stock.types.js';
import { getMovementDelta } from './stockRules.js';

// Impacto das movimentações no balanço da loja: quanto entrou, quanto se
// perdeu e quanto saiu em vendas, em dinheiro ao custo. Segue o "Impacto no
// Balanço de Estoque" do v2 do Figma; a definição ainda é confirmada pelo PO
// com o cliente (task [UX] da US-14).

/** A movimentação como a lista a mostra: o tipo com o sentido. */
export type MovementCategory =
  | 'purchase'
  | 'customerReturn'
  | 'supplierReturn'
  | 'adjustment'
  | 'breakage'
  | 'inventory'
  | 'sale';

type MovementFacts = Pick<
  StockMovement,
  'type' | 'direction' | 'quantity' | 'previousStock'
>;

export function getMovementCategory(
  movement: Pick<StockMovement, 'type' | 'direction'>,
): MovementCategory {
  if (movement.type === 'return') {
    return movement.direction === 'out' ? 'supplierReturn' : 'customerReturn';
  }
  return movement.type;
}

/**
 * Unidades que a movimentação pôs (positivo) ou tirou (negativo) do
 * estoque. No inventário, a diferença entre o contado e o que o sistema
 * tinha.
 */
export function getMovementUnits(movement: MovementFacts): number {
  return getMovementDelta(
    movement.previousStock,
    movement.type,
    movement.quantity,
    movement.direction,
  );
}

/**
 * Card do resumo em que a movimentação entra:
 * - entries: "Entradas ao custo" (compra, devolução de cliente e o ajuste ou
 *   o inventário que somam);
 * - losses: "Perdas / quebras ao custo" (quebra e o ajuste ou o inventário
 *   que tiram);
 * - sales: "Vendas (PDV)";
 * - supplierReturns: a mercadoria devolvida ao fornecedor, que não é perda
 *   (volta como crédito) e só entra no saldo.
 * Null no inventário sem diferença.
 */
export type BalanceGroup = 'entries' | 'losses' | 'sales' | 'supplierReturns';

export function getBalanceGroup(movement: MovementFacts): BalanceGroup | null {
  const units = getMovementUnits(movement);
  switch (getMovementCategory(movement)) {
    case 'purchase':
    case 'customerReturn':
      return 'entries';
    case 'supplierReturn':
      return 'supplierReturns';
    case 'breakage':
      return 'losses';
    case 'sale':
      return 'sales';
    case 'adjustment':
    case 'inventory':
      if (units === 0) return null;
      return units > 0 ? 'entries' : 'losses';
  }
}

/** Um card do resumo: o valor (centavos, sem sinal) e quantas movimentações. */
export interface BalanceLine {
  value: number;
  count: number;
}

export interface BalanceImpact {
  entries: BalanceLine & {
    /** Compras com NF-e entre as entradas: "18 compras registradas com NF-e". */
    invoicedPurchases: number;
  };
  losses: BalanceLine;
  sales: BalanceLine;
  supplierReturns: BalanceLine;
  /** O que o estoque ganhou (positivo) ou perdeu (negativo), em centavos. */
  net: number;
  /** Movimentações sem custo conhecido, que ficam fora dos valores. */
  withoutCost: number;
}

const EMPTY_LINE: BalanceLine = { value: 0, count: 0 };

/**
 * Valor da movimentação ao custo, com sinal: entrada positiva, saída
 * negativa. Null sem custo.
 */
export function getMovementValue(
  movement: MovementFacts,
  unitCost: number | null,
): number | null {
  if (unitCost === null) return null;
  return getMovementUnits(movement) * unitCost;
}

/**
 * Soma as movimentações por card. `costOf` dá o custo unitário (centavos)
 * de cada uma: o gravado na movimentação ou, sem ele, o do produto.
 */
export function getBalanceImpact<T extends MovementFacts>(
  movements: readonly T[],
  costOf: (movement: T) => number | null,
): BalanceImpact {
  const impact: BalanceImpact = {
    entries: { ...EMPTY_LINE, invoicedPurchases: 0 },
    losses: { ...EMPTY_LINE },
    sales: { ...EMPTY_LINE },
    supplierReturns: { ...EMPTY_LINE },
    net: 0,
    withoutCost: 0,
  };
  for (const movement of movements) {
    const group = getBalanceGroup(movement);
    if (!group) continue;
    const line = impact[group];
    line.count += 1;
    if (movement.type === 'purchase') impact.entries.invoicedPurchases += 1;
    const value = getMovementValue(movement, costOf(movement));
    if (value === null) {
      impact.withoutCost += 1;
      continue;
    }
    line.value += Math.abs(value);
    impact.net += value;
  }
  return impact;
}
