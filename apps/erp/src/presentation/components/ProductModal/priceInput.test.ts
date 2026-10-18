import { describe, expect, it } from 'vitest';
import { formatCentsForInput, parsePriceToCents } from './priceInput.js';

describe('parsePriceToCents', () => {
  it.each([
    ['19,90', 1990],
    ['R$ 1.234,56', 123456],
    ['10', 1000],
    ['0,00', 0],
    ['19.90', 1990],
    ['1.5', 150],
    ['1.234', 123400],
    // Acima do limite do backend ainda é um número: quem recusa é a
    // validação do formulário, com a mensagem do limite.
    ['21.474.836,48', 2147483648],
  ])('converts %s to cents', (value, expected) => {
    expect(parsePriceToCents(value)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    '-1,00',
    '1e3',
    '1,999',
    '1.999,5.0',
    '12abc',
    'abc',
    '99999999999999999999',
  ])('rejects invalid money: %s', (value) => {
    expect(parsePriceToCents(value)).toBeUndefined();
  });
});

describe('formatCentsForInput', () => {
  it.each([
    [1990, '19,90'],
    [5, '0,05'],
    [123456, '1.234,56'],
    [2147483647, '21.474.836,47'],
  ])('mostra %i centavos como %s, que o campo lê de volta', (cents, text) => {
    expect(formatCentsForInput(cents)).toBe(text);
    expect(parsePriceToCents(text)).toBe(cents);
  });
});
