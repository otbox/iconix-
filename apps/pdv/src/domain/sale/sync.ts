import type { StockWarning } from './sale.types.js';

// Envio das vendas ao backend principal (sistema central): os textos que o
// caixa mostra depois de registrar uma venda ou de reenviar as pendentes.

/** "Estoque ficou negativo: Pilha AA (−1 un.)". */
export function describeStockWarning({
  name,
  stockQuantity,
}: StockWarning): string {
  if (stockQuantity < 0) {
    // Sinal de menos tipográfico, que lê melhor que o hífen ao lado do número.
    return `Estoque ficou negativo: ${name} (−${Math.abs(stockQuantity)} un.)`;
  }
  return `Confira o estoque: ${name} (${stockQuantity} un.)`;
}

/** Por que a venda com produto de exemplo (id provisório) não vai ao backend. */
export const EXAMPLE_PRODUCT_REASON =
  'venda com produto de exemplo, que o sistema central não conhece';

/** Resultado do "Reenviar pendentes". */
export type ResendSummary = {
  /** Vendas que o backend aceitou agora. */
  sent: number;
  /** Vendas que ficaram pendentes porque o backend não respondeu. */
  notSent: number;
  /** Vendas que o backend recusou (continuam pendentes), com o motivo. */
  refused: Array<{ number: string; reason: string }>;
  /**
   * Números das vendas com produto de exemplo: o backend não conhece esses
   * produtos, então elas saíram dos pendentes e ficam só no caixa.
   */
  withExampleProducts: string[];
  stockWarnings: StockWarning[];
  /**
   * Vendas que continuam só no navegador porque a API local não respondeu
   * (ela é quem as manda ao sistema central).
   */
  keptInBrowser: number;
  /** A API local não respondeu: nada foi enviado ao sistema central agora. */
  localApiDown: boolean;
};

function sales(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Uma frase por resultado, na ordem: enviadas, fora do ar, recusadas, com
 * produto de exemplo e estoque.
 */
export function describeResendSummary(summary: ResendSummary): string {
  const parts: string[] = [];
  if (summary.localApiDown) {
    parts.push(
      summary.keptInBrowser > 0
        ? `Serviço local do caixa fora do ar: ${sales(
            summary.keptInBrowser,
            'venda continua só neste navegador',
            'vendas continuam só neste navegador',
          )}.`
        : 'Serviço local do caixa fora do ar: as vendas pendentes continuam guardadas.',
    );
  }
  if (summary.sent > 0) {
    parts.push(
      `${sales(summary.sent, 'venda enviada', 'vendas enviadas')} ao sistema central.`,
    );
  }
  if (summary.notSent > 0) {
    parts.push(
      `Sistema central fora do ar: ${sales(
        summary.notSent,
        'venda continua pendente',
        'vendas continuam pendentes',
      )}.`,
    );
  }
  for (const { number, reason } of summary.refused) {
    parts.push(
      `${number} recusada pelo sistema central: ${reason.replace(/\.?$/, '.')}`,
    );
  }
  for (const number of summary.withExampleProducts) {
    parts.push(`${number} fica só no caixa: ${EXAMPLE_PRODUCT_REASON}.`);
  }
  for (const warning of summary.stockWarnings) {
    parts.push(`${describeStockWarning(warning)}.`);
  }
  return parts.length > 0 ? parts.join(' ') : 'Nenhuma venda pendente.';
}
