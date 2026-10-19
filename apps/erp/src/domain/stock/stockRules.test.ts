import { describe, expect, it } from 'vitest';
import {
  getDistanceToIdeal,
  getDistanceToMinimum,
  getGrossMarginPercent,
  getLotTotalCost,
  getMovementDelta,
  getMovementDirection,
  getMovementOutcome,
  getQuantityToIdeal,
  getStockLevel,
  getStockSituation,
  isOutOfStock,
  validateStockMovement,
} from './stockRules.js';

const PILHA = { currentStock: 4, minStock: 20, idealStock: 60 };

describe('situação do estoque', () => {
  it.each([
    ['Pilha AA', PILHA, 'critical', 'critical'],
    [
      'Caixinha de Som',
      { currentStock: 12, minStock: 10, idealStock: 25 },
      'warning',
      'warning',
    ],
    [
      'Tricô',
      { currentStock: 18, minStock: 10, idealStock: 30 },
      'normal',
      'aboveMinimum',
    ],
    [
      'Relógio',
      { currentStock: 15, minStock: 10, idealStock: 20 },
      'normal',
      'regular',
    ],
    [
      'Mouse Pad',
      { currentStock: 29, minStock: 15, idealStock: 40 },
      'normal',
      'regular',
    ],
    [
      'Café',
      { currentStock: 45, minStock: 25, idealStock: 50 },
      'normal',
      'healthy',
    ],
  ] as const)(
    'bate com a linha "%s" do Figma',
    (_name, levels, situation, level) => {
      expect(getStockSituation(levels)).toBe(situation);
      expect(getStockLevel(levels)).toBe(level);
    },
  );

  it('fica em ATENÇÃO no mínimo exato e em CRÍTICO uma unidade abaixo', () => {
    expect(
      getStockSituation({ currentStock: 20, minStock: 20, idealStock: 60 }),
    ).toBe('warning');
    expect(
      getStockSituation({ currentStock: 19, minStock: 20, idealStock: 60 }),
    ).toBe('critical');
  });

  it('sem nada na prateleira é CRÍTICO mesmo com mínimo zero', () => {
    const levels = { currentStock: 0, minStock: 0, idealStock: 10 };
    expect(getStockSituation(levels)).toBe('critical');
    expect(isOutOfStock(levels)).toBe(true);
  });

  it('com o ideal abaixo do mínimo, quem está no mínimo está bem', () => {
    expect(
      getStockLevel({ currentStock: 10, minStock: 10, idealStock: 5 }),
    ).toBe('healthy');
  });
});

describe('distâncias até o mínimo e o ideal', () => {
  it('a Pilha AA está 16 un. abaixo do mínimo e precisa de 56 para o ideal', () => {
    expect(getDistanceToMinimum(PILHA)).toBe(-16);
    expect(getDistanceToIdeal(PILHA)).toBe(-56);
    expect(getQuantityToIdeal(PILHA)).toBe(56);
  });

  it('a Caixinha está 2 un. acima do mínimo', () => {
    expect(
      getDistanceToMinimum({ currentStock: 12, minStock: 10, idealStock: 25 }),
    ).toBe(2);
  });

  it('acima do ideal não há o que repor', () => {
    expect(
      getQuantityToIdeal({ currentStock: 70, minStock: 20, idealStock: 60 }),
    ).toBe(0);
  });
});

describe('movimentações', () => {
  it('a compra de 56 un. leva a Pilha AA de 4 para 60 e atinge o ideal', () => {
    expect(getMovementOutcome(PILHA, 'purchase', 56)).toEqual({
      previousStock: 4,
      delta: 56,
      resultingStock: 60,
      situation: 'normal',
      reachesIdeal: true,
    });
  });

  it('devolução soma, ajuste tira e inventário troca pelo contado', () => {
    expect(getMovementDelta(10, 'return', 3)).toBe(3);
    expect(getMovementDelta(10, 'adjustment', 3)).toBe(-3);
    expect(getMovementDelta(10, 'inventory', 7)).toBe(-3);
    expect(getMovementOutcome(PILHA, 'inventory', 25)).toMatchObject({
      resultingStock: 25,
      situation: 'warning',
      reachesIdeal: false,
    });
  });

  it('recusa quantidade vazia, quebrada, negativa ou zero', () => {
    expect(validateStockMovement(4, 'purchase', 0)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'purchase', -1)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'purchase', 1.5)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'purchase', Number.NaN)).toBe(
      'invalidQuantity',
    );
    expect(validateStockMovement(4, 'purchase', 56)).toBeNull();
  });

  it('aceita inventário com zero contado', () => {
    expect(validateStockMovement(4, 'inventory', 0)).toBeNull();
  });

  it('não deixa o ajuste tirar mais do que existe', () => {
    expect(validateStockMovement(4, 'adjustment', 5)).toBe('exceedsStock');
    expect(validateStockMovement(4, 'adjustment', 4)).toBeNull();
  });

  it('a quebra de 2 un. leva 5 para 3, e não tira mais do que existe', () => {
    expect(getMovementDelta(5, 'breakage', 2)).toBe(-2);
    expect(
      getMovementOutcome({ ...PILHA, currentStock: 5 }, 'breakage', 2),
    ).toMatchObject({ resultingStock: 3, delta: -2 });
    expect(validateStockMovement(5, 'breakage', 6)).toBe('exceedsStock');
  });

  it('o ajuste manual também soma, com o sentido "in"', () => {
    expect(getMovementDelta(10, 'adjustment', 3, 'in')).toBe(3);
    expect(getMovementDelta(10, 'adjustment', 3, 'out')).toBe(-3);
    // Somando, não há o que faltar.
    expect(validateStockMovement(4, 'adjustment', 50, 'in')).toBeNull();
  });

  it('a devolução de cliente soma e a devolução para o fornecedor tira', () => {
    expect(getMovementDelta(10, 'return', 3, 'in')).toBe(3);
    expect(getMovementDelta(10, 'return', 3, 'out')).toBe(-3);
    expect(validateStockMovement(2, 'return', 3, 'out')).toBe('exceedsStock');
    expect(validateStockMovement(2, 'return', 3)).toBeNull();
  });

  it('a venda do PDV, que só o backend grava, tira', () => {
    expect(getMovementDirection('sale')).toBe('out');
    expect(getMovementDelta(10, 'sale', 1)).toBe(-1);
  });

  it('sem o sentido, vale o de antes do campo: devolução soma e ajuste tira', () => {
    expect(getMovementDirection('return', null)).toBe('in');
    expect(getMovementDirection('adjustment', undefined)).toBe('out');
    expect(getMovementDirection('inventory')).toBeNull();
    // O sentido não muda a compra nem a quebra.
    expect(getMovementDirection('purchase', 'out')).toBe('in');
    expect(getMovementDirection('breakage', 'in')).toBe('out');
  });
});

describe('custos', () => {
  it('o lote de 56 un. a R$ 8,20 custa R$ 459,20', () => {
    expect(getLotTotalCost(820, 56)).toBe(45920);
  });

  it('vender a R$ 15,90 o que custa R$ 8,20 dá 48,4% de margem bruta', () => {
    expect(getGrossMarginPercent(1590, 820)).toBeCloseTo(48.4, 1);
  });

  it('sem preço de venda não há margem', () => {
    expect(getGrossMarginPercent(0, 820)).toBeNull();
  });
});
