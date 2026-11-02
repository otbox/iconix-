import { describe, expect, it } from 'vitest';
import { getMovementDelta, validateStockMovement } from './stock.rules.js';

describe('getMovementDelta', () => {
  it('soma em compra e devolução, tira em ajuste', () => {
    expect(getMovementDelta(4, 'purchase', 56)).toBe(56);
    expect(getMovementDelta(4, 'return', 2)).toBe(2);
    expect(getMovementDelta(4, 'adjustment', 3)).toBe(-3);
  });

  it('no inventário, a quantidade contada substitui o estoque', () => {
    expect(getMovementDelta(4, 'inventory', 10)).toBe(6);
    expect(getMovementDelta(4, 'inventory', 0)).toBe(-4);
  });
});

describe('validateStockMovement', () => {
  it('recusa quantidade zero fora do inventário', () => {
    expect(validateStockMovement(4, 'purchase', 0)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'adjustment', 0)).toBe('invalidQuantity');
  });

  it('aceita zero no inventário', () => {
    expect(validateStockMovement(4, 'inventory', 0)).toBeNull();
  });

  it('recusa quantidade decimal ou negativa', () => {
    expect(validateStockMovement(4, 'purchase', 1.5)).toBe('invalidQuantity');
    expect(validateStockMovement(4, 'return', -1)).toBe('invalidQuantity');
  });

  it('recusa ajuste maior que o estoque', () => {
    expect(validateStockMovement(4, 'adjustment', 5)).toBe('exceedsStock');
    expect(validateStockMovement(4, 'adjustment', 4)).toBeNull();
  });

  it('deixa o estoque negativo (vendas) recusar qualquer ajuste', () => {
    expect(validateStockMovement(-2, 'adjustment', 1)).toBe('exceedsStock');
  });
});
