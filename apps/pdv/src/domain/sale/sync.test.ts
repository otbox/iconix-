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
  it('junta enviadas, recusadas, com produto de exemplo e avisos de estoque', () => {
    expect(
      describeResendSummary({
        sent: 2,
        notSent: 0,
        refused: [{ number: 'OFF-0003', reason: 'Produto não encontrado' }],
        withExampleProducts: ['OFF-0001'],
        stockWarnings: [pilha],
      }),
    ).toBe(
      '2 vendas enviadas ao sistema central. OFF-0003 recusada pelo sistema central: Produto não encontrado. OFF-0001 fica só no caixa: venda com produto de exemplo, que o sistema central não conhece. Estoque ficou negativo: Pilha AA (−1 un.).',
    );
  });

  it('avisa quando o sistema central não respondeu', () => {
    expect(
      describeResendSummary({
        sent: 0,
        notSent: 1,
        refused: [],
        withExampleProducts: [],
        stockWarnings: [],
      }),
    ).toBe('Sistema central fora do ar: 1 venda continua pendente.');
  });
});
