import { describe, expect, it } from 'vitest';
import {
  addScannedProduct,
  buildEntryBatch,
  countEntryUnits,
  parseEntryQuantity,
  removeEntryLine,
  setEntryQuantity,
} from './stockEntry.js';

const PILHA = { id: 'pilha', name: 'Pilha AA', code: 'EL012', barcode: '1' };
const CAFE = { id: 'cafe', name: 'Café', code: 'AL402', barcode: null };

describe('stockEntry', () => {
  it('a primeira leitura entra com 1 e a seguinte soma 1, no topo', () => {
    let lines = addScannedProduct([], PILHA);
    lines = addScannedProduct(lines, CAFE);
    lines = addScannedProduct(lines, PILHA);
    expect(lines.map((line) => [line.product.id, line.quantityText])).toEqual([
      ['pilha', '2'],
      ['cafe', '1'],
    ]);
    expect(countEntryUnits(lines)).toBe(3);
  });

  it('a quantidade ajustada vai no lote', () => {
    const lines = setEntryQuantity(addScannedProduct([], PILHA), 'pilha', '12');
    expect(buildEntryBatch(lines, '2026-11-18')).toEqual({
      date: '2026-11-18',
      items: [{ productId: 'pilha', quantity: 12 }],
    });
  });

  it('o campo só guarda dígitos, e a leitura depois de apagar volta a 1', () => {
    let lines = setEntryQuantity(addScannedProduct([], PILHA), 'pilha', 'a');
    expect(lines[0].quantityText).toBe('');
    lines = addScannedProduct(lines, PILHA);
    expect(lines[0].quantityText).toBe('1');
  });

  it('quantidade zero ou vazia não monta lote (o backend recusaria)', () => {
    const lines = setEntryQuantity(addScannedProduct([], PILHA), 'pilha', '0');
    expect(parseEntryQuantity('0')).toBeNull();
    expect(parseEntryQuantity('')).toBeNull();
    expect(buildEntryBatch(lines, '2026-11-18')).toBeNull();
  });

  it('lista vazia não monta lote', () => {
    const lines = removeEntryLine(addScannedProduct([], PILHA), 'pilha');
    expect(buildEntryBatch(lines, '2026-11-18')).toBeNull();
  });
});
