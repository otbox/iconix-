// Produto como o caixa precisa dele: o que aparece na linha da sacola
// ("#Y5ZQC • Duracell / Loja ES") e o que a busca e o leitor procuram.
export type PdvProduct = {
  id: string;
  name: string;
  /** Código interno gerado pelo backend, sem o "#" (ex.: "Y5ZQC"). */
  code: string;
  /** EAN-13 lido pelo leitor de código de barras; null quando não tem. */
  barcode: string | null;
  /** Marca ou variação mostrada depois do código (ex.: "Tam: M • Cor: Areia"). */
  detail: string;
  priceInCents: number;
  /**
   * Unidades na loja quando os produtos foram carregados (o estoque do
   * backend). null quando não conferido: produto de exemplo ou backend fora.
   */
  stockQuantity: number | null;
};
