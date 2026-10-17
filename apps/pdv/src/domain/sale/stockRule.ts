// Regra do item sem estoque suficiente na sacola (US-12). Tudo o que o caixa
// faz quando a sacola passa do estoque sai daqui: a busca, o leitor, o "+"
// da linha e o aviso na linha usam estas funções.

/**
 * - `block`: o item não entra; a mensagem aparece e o foco volta à busca.
 * - `warn`: o item entra, com aviso na linha.
 * - `allow`: o item entra sem aviso (como antes desta regra).
 */
export type StockRuleMode = 'block' | 'warn' | 'allow';

// DECISÃO DO PO PENDENTE: "avisar" é o padrão até o PO escolher. Para trocar,
// mude só esta constante ('block', 'warn' ou 'allow'). Se for "bloquear", a
// trava no POST /api/v1/sales do backend é a #49 (alinhar com o ADR-05, que
// aceita estoque negativo offline).
export const STOCK_RULE_MODE: StockRuleMode = 'warn';

export type StockCheck = {
  /** Unidades em estoque; null quando não conferido (exemplo, backend fora). */
  stock: number | null;
  /** A quantidade pedida passa do estoque conhecido. */
  short: boolean;
  /** O que o caixa faz: o item entra, entra com aviso ou não entra. */
  outcome: 'add' | 'warn' | 'block';
};

/**
 * Confere se a sacola pode ter `quantity` unidades do produto (o que já está
 * na sacola mais a que está entrando). Estoque desconhecido não segura a
 * venda (ADR-05): o item entra e a linha mostra "não conferido".
 */
export function checkStock(
  stock: number | null,
  quantity: number,
  mode: StockRuleMode,
): StockCheck {
  const short = stock !== null && quantity > stock;
  if (!short || mode === 'allow') return { stock, short, outcome: 'add' };
  return { stock, short, outcome: mode };
}

/** "3 un. em estoque", "Sem estoque" ou "Estoque não conferido". */
export function describeStock(stock: number | null): string {
  if (stock === null) return 'Estoque não conferido';
  if (stock <= 0) return 'Sem estoque';
  return `${stock} un. em estoque`;
}

/** Aviso da linha que passou do estoque: "Sem estoque" ou "Só 1 un. em estoque". */
export function describeShortage(stock: number): string {
  return stock <= 0 ? 'Sem estoque' : `Só ${stock} un. em estoque`;
}

/**
 * Mensagem do caixa depois de conferir o estoque, ou null quando não há o que
 * dizer (o item entrou sem passar do estoque, ou o estoque não foi conferido).
 */
export function describeStockCheck(
  productName: string,
  { stock, outcome }: StockCheck,
): string | null {
  if (outcome === 'add' || stock === null) return null;
  const situation =
    stock <= 0 ? 'está sem estoque' : `tem só ${stock} un. em estoque`;
  return outcome === 'block'
    ? `Item não adicionado: ${productName} ${situation}.`
    : `Atenção: ${productName} ${situation}. O item entrou na sacola.`;
}
