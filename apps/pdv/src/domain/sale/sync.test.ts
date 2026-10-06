import { describe, expect, it } from 'vitest';
import { describeResendSummary, describeStockWarning } from './sync.js';

const pilha = { productId: 'p-1', name: 'Pilha AA', stockQuantity: -1 };

describe('describeStockWarning', () => {
  it('mostra o estoque negativo com o sinal de menos', () => {
    expect(describeStockWarning(pilha)).toBe(
      'Estoque ficou negativo: Pilha AA (−1 un.)',
    );
  });
});

describe('describeResendSummary', () => {
  it('junta enviadas, recusadas e avisos de estoque', () => {
    expect(
      describeResendSummary({
        sent: 2,
        notSent: 0,
        refused: [{ number: 'OFF-0003', reason: 'Produto não encontrado' }],
        stockWarnings: [pilha],
      }),
    ).toBe(
      '2 vendas enviadas ao sistema central. OFF-0003 recusada pelo sistema central: Produto não encontrado. Estoque ficou negativo: Pilha AA (−1 un.).',
    );
  });

  it('avisa quando o sistema central não respondeu', () => {
    expect(
      describeResendSummary({
        sent: 0,
        notSent: 1,
        refused: [],
        stockWarnings: [],
      }),
    ).toBe('Sistema central fora do ar: 1 venda continua pendente.');
  });
});
