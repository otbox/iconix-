import type {
  StockLevels,
  StockMovementDirection,
  StockMovementRecordType,
  StockMovementType,
} from './stock.types.js';

/** Selo da tela de estoque: CRÍTICO, ATENÇÃO ou NORMAL. */
export type StockSituation = 'critical' | 'warning' | 'normal';

/**
 * A situação com a legenda da pílula de estoque do Figma: dentro do NORMAL,
 * "Acima do mín", "Regular" e "Saudável" dizem o quanto falta até o ideal.
 */
export type StockLevel =
  'critical' | 'warning' | 'aboveMinimum' | 'regular' | 'healthy';

// Limites, em fração do caminho entre o mínimo (0) e o ideal (1). Saíram das
// linhas do Figma: Caixinha 12 un. (mín. 10, ideal 25) fica em ATENÇÃO,
// Tricô 18 (10/30) em "Acima do mín", Relógio 15 (10/20) e Mouse Pad 29
// (15/40) em "Regular", e Café 45 (25/50) em "Saudável".
const WARNING_UNTIL = 0.25;
const ABOVE_MINIMUM_UNTIL = 0.5;
const REGULAR_UNTIL = 0.8;

export function getStockLevel(levels: StockLevels): StockLevel {
  const { currentStock, minStock, idealStock } = levels;
  // Sem nada na prateleira, não dá para vender, mesmo com mínimo zero.
  if (currentStock <= 0 || currentStock < minStock) return 'critical';

  // Ideal igual ou abaixo do mínimo (cadastro incompleto): quem já está no
  // mínimo está no ideal.
  const range = idealStock - minStock;
  const position = range > 0 ? (currentStock - minStock) / range : 1;

  if (position < WARNING_UNTIL) return 'warning';
  if (position < ABOVE_MINIMUM_UNTIL) return 'aboveMinimum';
  if (position < REGULAR_UNTIL) return 'regular';
  return 'healthy';
}

export function getStockSituation(levels: StockLevels): StockSituation {
  const level = getStockLevel(levels);
  return level === 'critical' || level === 'warning' ? level : 'normal';
}

export function isOutOfStock(levels: StockLevels): boolean {
  return levels.currentStock <= 0;
}

/**
 * Quanto sobra (positivo) ou falta (negativo) até o mínimo: o "+2 un p/ mín"
 * e o "-16 un p/ mín" da coluna Estoque atual.
 */
export function getDistanceToMinimum(levels: StockLevels): number {
  return levels.currentStock - levels.minStock;
}

/** Quanto sobra (positivo) ou falta (negativo) até o ideal. */
export function getDistanceToIdeal(levels: StockLevels): number {
  return levels.currentStock - levels.idealStock;
}

/** Quanto comprar para chegar ao ideal: o "+56 un" do botão "Repor". */
export function getQuantityToIdeal(levels: StockLevels): number {
  return Math.max(0, levels.idealStock - levels.currentStock);
}

/**
 * Sentido da movimentação: "in" soma, "out" tira e null no inventário, em
 * que a contagem decide. Na devolução e no ajuste, sem direction vale o de
 * antes do campo existir (devolução soma, ajuste tira).
 */
export function getMovementDirection(
  type: StockMovementRecordType,
  direction?: StockMovementDirection | null,
): StockMovementDirection | null {
  switch (type) {
    case 'purchase':
      return 'in';
    case 'return':
      return direction ?? 'in';
    case 'adjustment':
      return direction ?? 'out';
    case 'breakage':
    case 'sale':
      return 'out';
    case 'inventory':
      return null;
  }
}

/** Quanto o estoque muda com a movimentação (negativo quando tira). */
export function getMovementDelta(
  currentStock: number,
  type: StockMovementRecordType,
  quantity: number,
  direction?: StockMovementDirection | null,
): number {
  const sense = getMovementDirection(type, direction);
  // No inventário a quantidade é a contada: ela substitui o estoque.
  if (sense === null) return quantity - currentStock;
  return sense === 'in' ? quantity : -quantity;
}

/**
 * Mínimo de estoque que o Sergio pode gravar: inteiro a partir de zero. Com
 * zero, o produto só fica crítico quando zera.
 */
export function isValidMinStock(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export type StockMovementProblem =
  // Quantidade vazia, quebrada, negativa ou zero (no inventário, zero vale).
  | 'invalidQuantity'
  // Uma saída (ajuste, quebra, devolução ao fornecedor) tiraria mais do
  // que existe.
  | 'exceedsStock';

export function validateStockMovement(
  currentStock: number,
  type: StockMovementType,
  quantity: number,
  direction?: StockMovementDirection | null,
): StockMovementProblem | null {
  const smallest = type === 'inventory' ? 0 : 1;
  if (!Number.isInteger(quantity) || quantity < smallest) {
    return 'invalidQuantity';
  }
  const leaves = getMovementDirection(type, direction) === 'out';
  if (leaves && quantity > currentStock) return 'exceedsStock';
  return null;
}

export interface StockMovementOutcome {
  previousStock: number;
  delta: number;
  resultingStock: number;
  /** Situação depois da movimentação. */
  situation: StockSituation;
  /** "Meta Ideal Atingida": o estoque chega ao ideal ou passa dele. */
  reachesIdeal: boolean;
}

/**
 * O resultado que o painel mostra antes de confirmar, como em
 * "Estoque: 04 un + 56 un = 60 un". Não confere a quantidade: para isso há
 * o validateStockMovement.
 */
export function getMovementOutcome(
  levels: StockLevels,
  type: StockMovementType,
  quantity: number,
  direction?: StockMovementDirection | null,
): StockMovementOutcome {
  const delta = getMovementDelta(
    levels.currentStock,
    type,
    quantity,
    direction,
  );
  const resultingStock = levels.currentStock + delta;
  return {
    previousStock: levels.currentStock,
    delta,
    resultingStock,
    situation: getStockSituation({ ...levels, currentStock: resultingStock }),
    reachesIdeal: resultingStock >= levels.idealStock,
  };
}

/** "Custo Total do Lote", em centavos: R$ 8,20 × 56 = R$ 459,20. */
export function getLotTotalCost(unitCost: number, quantity: number): number {
  return unitCost * quantity;
}

/**
 * "Margem Bruta" em porcentagem, de 0 a 100: (15,90 − 8,20) / 15,90 = 48,4%.
 * Null sem preço à vista, porque a conta dividiria por zero.
 */
export function getGrossMarginPercent(
  cashPrice: number,
  unitCost: number,
): number | null {
  if (cashPrice <= 0) return null;
  return ((cashPrice - unitCost) / cashPrice) * 100;
}
