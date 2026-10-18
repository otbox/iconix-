// Campos do produto que as telas Produtos & Preços e Gestão & Estoque do
// Figma mostram, mas que o backend ainda não tem. Hoje eles vêm do adaptador
// provisório (infrastructure/api/productExtrasApi.ts); os nomes já são os do
// contrato esperado, para a troca pelo backend não mudar as telas.
export interface ProductExtras {
  /** Marca, ex.: "PowerMax". Null quando o produto não tem. */
  brand: string | null;
  /** Detalhe ou variação, ex.: "Longa Duração" ou "Tam M/G". */
  variant: string | null;
  /** Código interno sem o "#", ex.: "EL-012" (a tela mostra "#EL-012"). */
  sku: string;
  /** EAN-13. Null quando o produto não tem código de barras. */
  barcode: string | null;
  /**
   * Preço "de" da promoção, em centavos. Só vem quando é maior que o preço
   * de venda (o produto está em promoção); senão é null.
   */
  originalPrice: number | null;
  /** Selo "Mais Vendido". No backend, vai sair das vendas. */
  isBestSeller: boolean;
}

/** Um preço que o produto já teve, para o histórico de preço. */
export interface PriceHistoryEntry {
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  costPrice: number | null; // centavos; null quando não se sabe
  changedAt: string; // ISO 8601
}
