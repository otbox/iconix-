import { describe, expect, it } from 'vitest';
import {
  emptyFiadoForm,
  formatDueDate,
  toNewFiado,
  validateFiadoForm,
} from './fiadoForm.js';

const VALID = {
  customerName: '  Dona Maria ',
  amount: '45,90',
  dueDate: '2026-11-25',
  note: '  ',
};

describe('validateFiadoForm', () => {
  it('aceita nome, valor e data', () => {
    expect(validateFiadoForm(VALID)).toEqual({});
  });

  it('pede nome, valor e data quando faltam', () => {
    expect(validateFiadoForm(emptyFiadoForm(''))).toEqual({
      customerName: 'Informe o nome do cliente.',
      amount: 'Informe o valor.',
      dueDate: 'Informe a data prevista.',
    });
  });

  it.each(['0', '0,00', '-10'])('recusa o valor %s', (amount) => {
    expect(validateFiadoForm({ ...VALID, amount }).amount).toBe(
      'O valor deve ser maior que zero.',
    );
  });

  it('recusa valor que não é número', () => {
    expect(validateFiadoForm({ ...VALID, amount: 'abc' }).amount).toBe(
      'Valor inválido. Use o formato 45,90.',
    );
  });
});

describe('toNewFiado', () => {
  it('limpa o nome, converte para centavos e manda observação vazia como null', () => {
    expect(toNewFiado(VALID)).toEqual({
      customerName: 'Dona Maria',
      amount: 4590,
      dueDate: '2026-11-25',
      note: null,
    });
  });
});

describe('formatDueDate', () => {
  it('mostra a data no formato brasileiro', () => {
    expect(formatDueDate('2026-11-05')).toBe('05/11/2026');
  });
});
