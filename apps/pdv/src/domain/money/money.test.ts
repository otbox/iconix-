import { describe, expect, it } from 'vitest';
import {
  centsToReais,
  formatCentsForInput,
  formatPriceInCents,
  parseReaisToCents,
} from './money.js';

// O Intl separa "R$" do valor com um espaço que não quebra a linha.
const withPlainSpaces = (text: string) => text.replace(/\s/g, ' ');

describe('formatPriceInCents', () => {
  it('formata centavos em reais', () => {
    expect(withPlainSpaces(formatPriceInCents(35150))).toBe('R$ 351,50');
    expect(withPlainSpaces(formatPriceInCents(0))).toBe('R$ 0,00');
  });
});

describe('formatCentsForInput', () => {
  it('formata o valor do campo de um jeito que a leitura entende', () => {
    expect(formatCentsForInput(35150)).toBe('351,50');
    expect(formatCentsForInput(123456)).toBe('1.234,56');
    expect(parseReaisToCents(formatCentsForInput(123456))).toBe(123456);
  });
});

describe('centsToReais', () => {
  it('converte para o total em reais da API local', () => {
    expect(centsToReais(33000)).toBe(330);
    expect(centsToReais(1590)).toBe(15.9);
  });
});

describe('parseReaisToCents', () => {
  it.each([
    ['350', 35000],
    ['350,00', 35000],
    ['350,5', 35050],
    ['21,50', 2150],
    ['R$ 21,50', 2150],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['21.50', 2150],
    ['0,99', 99],
    ['350,', 35000],
  ])('lê "%s" como %i centavos', (text, cents) => {
    expect(parseReaisToCents(text)).toBe(cents);
  });

  it.each(['', '   ', 'abc', '10,999', '-5', '1,2,3'])(
    'não aceita "%s"',
    (text) => {
      expect(parseReaisToCents(text)).toBeNull();
    },
  );
});
