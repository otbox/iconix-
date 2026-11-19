// Campo do produto que as telas Produtos & Preços e Gestão & Estoque do
// Figma mostram, mas que o backend ainda não tem. Hoje ele vem do adaptador
// provisório (infrastructure/api/productExtrasApi.ts); o nome já é o do
// contrato esperado, para a troca pelo backend não mudar as telas. A marca e
// o detalhe já são do produto (`brand` e `variant`, #216), e a promoção
// também (`originalPrice`, `originalPixPrice`, `promotionEndsAt` e
// `promotion`, #243).
export interface ProductExtras {
  /** Selo "Mais Vendido". No backend, vai sair das vendas. */
  isBestSeller: boolean;
}
