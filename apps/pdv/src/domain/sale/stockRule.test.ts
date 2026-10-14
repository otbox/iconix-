import { describe, expect, it } from 'vitest';
import {
  checkStock,
  describeShortage,
  describeStock,
  describeStockCheck,
  STOCK_RULE_MODE,
} from './stockRule.js';

describe('regra do item sem estoque', () => {
  it('o padrão é avisar, até a decisão do PO', () => {
    expect(STOCK_RULE_MODE).toBe('warn');
  });

  it('dentro do estoque, o item entra nos três modos', () => {
    for (const mode of ['block', 'warn', 'allow'] as const) {
      expect(checkStock(2, 2, mode)).toEqual({
        stock: 2,
        short: false,
        outcome: 'add',
      });
    }
  });

  it('com 1 un., a 2ª unidade segue o modo escolhido', () => {
    expect(checkStock(1, 2, 'block')).toEqual({
      stock: 1,
      short: true,
      outcome: 'block',
    });
    expect(checkStock(1, 2, 'warn').outcome).toBe('warn');
    expect(checkStock(1, 2, 'allow')).toEqual({
      stock: 1,
      short: true,
      outcome: 'add',
    });
  });

  it('com 0 un. (ou negativo), a primeira unidade já passa do estoque', () => {
    expect(checkStock(0, 1, 'block').outcome).toBe('block');
    expect(checkStock(-2, 1, 'warn').outcome).toBe('warn');
  });

  it('estoque não conferido não segura a venda em nenhum modo', () => {
    for (const mode of ['block', 'warn', 'allow'] as const) {
      expect(checkStock(null, 50, mode)).toEqual({
        stock: null,
        short: false,
        outcome: 'add',
      });
    }
  });

  it('descreve o estoque para a busca e a linha', () => {
    expect(describeStock(3)).toBe('3 un. em estoque');
    expect(describeStock(0)).toBe('Sem estoque');
    expect(describeStock(-1)).toBe('Sem estoque');
    expect(describeStock(null)).toBe('Estoque não conferido');
    expect(describeShortage(1)).toBe('Só 1 un. em estoque');
    expect(describeShortage(0)).toBe('Sem estoque');
  });

  it('a mensagem diz se o item entrou ou não', () => {
    expect(describeStockCheck('Pilha', checkStock(1, 2, 'block'))).toBe(
      'Item não adicionado: Pilha tem só 1 un. em estoque.',
    );
    expect(describeStockCheck('Pilha', checkStock(0, 1, 'warn'))).toBe(
      'Atenção: Pilha está sem estoque. O item entrou na sacola.',
    );
    expect(describeStockCheck('Pilha', checkStock(1, 2, 'allow'))).toBeNull();
    expect(
      describeStockCheck('Pilha', checkStock(null, 2, 'block')),
    ).toBeNull();
    expect(describeStockCheck('Pilha', checkStock(5, 2, 'warn'))).toBeNull();
  });
});
