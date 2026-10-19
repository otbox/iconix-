import { describe, expect, it } from 'vitest';
import { EXAMPLE_PRODUCTS } from '../../infrastructure/api/provisional/exampleProducts.js';
import {
  addProductToCart,
  changeCartLineQuantity,
  describeBagCount,
  lineTotalInCents,
  quantityInCart,
  removeCartLine,
  summarizeCart,
  type CartLine,
} from './cart.js';
import type { PdvProduct } from './product.types.js';

function product(code: string): PdvProduct {
  const found = EXAMPLE_PRODUCTS.find((item) => item.code === code);
  if (!found) throw new Error(`Produto de exemplo ${code} não existe`);
  return found;
}

// A venda do Figma: 5 linhas e 7 unidades.
function figmaSale(): CartLine[] {
  let lines: CartLine[] = [];
  for (const code of [
    'TR-108',
    'AL-402',
    'AL-402',
    'EL-890',
    'EL-012',
    'EL-012',
    'AC-304',
  ]) {
    lines = addProductToCart(lines, product(code));
  }
  return lines;
}

describe('sacola', () => {
  it('adicionar o mesmo produto soma a quantidade na mesma linha', () => {
    const once = addProductToCart([], product('EL-012'));
    const twice = addProductToCart(once, product('EL-012'));

    expect(once).toEqual([{ product: product('EL-012'), quantity: 1 }]);
    expect(twice).toHaveLength(1);
    expect(twice[0].quantity).toBe(2);
    expect(lineTotalInCents(twice[0])).toBe(3180);
  });

  it('não altera a lista recebida', () => {
    const lines = addProductToCart([], product('EL-012'));
    addProductToCart(lines, product('EL-012'));

    expect(lines[0].quantity).toBe(1);
  });

  it('muda a quantidade e tira a linha quando chega a zero', () => {
    const lines = figmaSale();

    const changed = changeCartLineQuantity(lines, product('AC-304').id, 3);
    expect(
      changed.find((line) => line.product.code === 'AC-304')?.quantity,
    ).toBe(3);

    const removed = changeCartLineQuantity(lines, product('AC-304').id, 0);
    expect(removed.map((line) => line.product.code)).not.toContain('AC-304');
  });

  it('conta as unidades do produto que já estão na sacola', () => {
    const lines = figmaSale();

    expect(quantityInCart(lines, product('EL-012').id)).toBe(2);
    expect(quantityInCart(lines, product('AC-110').id)).toBe(0);
  });

  it('remove uma linha', () => {
    const lines = removeCartLine(figmaSale(), product('EL-890').id);

    expect(lines.map((line) => line.product.code)).toEqual([
      'TR-108',
      'AL-402',
      'EL-012',
      'AC-304',
    ]);
  });

  it('resume a venda do Figma: 5 itens, 7 unidades e R$ 351,50', () => {
    const summary = summarizeCart(figmaSale());

    expect(summary).toEqual({
      lineCount: 5,
      unitCount: 7,
      subtotalInCents: 35150,
    });
    expect(describeBagCount(summary)).toBe('5 itens na sacola (7 unidades)');
  });

  it('usa o singular com um item só', () => {
    const summary = summarizeCart(addProductToCart([], product('EL-012')));

    expect(describeBagCount(summary)).toBe('1 item na sacola (1 unidade)');
  });

  it('sacola vazia não tem subtotal', () => {
    expect(summarizeCart([])).toEqual({
      lineCount: 0,
      unitCount: 0,
      subtotalInCents: 0,
    });
  });
});
