// Produto como o caixa precisa dele: o que aparece na linha da sacola
// ("#EL-012 • Duracell / Loja ES") e o que a busca e o leitor procuram.
export type PdvProduct = {
  id: string;
  name: string;
  /** Código interno, sem o "#" (ex.: "EL-012"). */
  sku: string;
  /** EAN-13 lido pelo leitor de código de barras; null quando não tem. */
  barcode: string | null;
  /** Marca ou variação mostrada depois do SKU (ex.: "Tam: M • Cor: Areia"). */
  detail: string;
  priceInCents: number;
  /**
   * Unidades na loja quando os produtos foram carregados (o estoque do
   * backend). null quando não conferido: produto de exemplo ou backend fora.
   */
  stockQuantity: number | null;
};
