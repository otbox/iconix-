// Campos do produto que as telas Produtos & Preços e Gestão & Estoque do
// Figma mostram, mas que o backend ainda não tem. Hoje eles vêm do adaptador
// provisório (infrastructure/api/productExtrasApi.ts); os nomes já são os do
// contrato esperado, para a troca pelo backend não mudar as telas. A marca e
// o detalhe já são do produto (`brand` e `variant`, #216).
export interface ProductExtras {
  /**
   * Preço "de" da promoção, em centavos. Só vem quando é maior que o preço
   * de venda (o produto está em promoção); senão é null.
   */
  originalPrice: number | null;
  /** Selo "Mais Vendido". No backend, vai sair das vendas. */
  isBestSeller: boolean;
}
