// Formato devolvido por GET /api/v1/catalog/products (CatalogProductDto no
// backend): só o que o cliente final pode ver, sem dados internos do ERP.
export type CatalogProduct = {
  id: string;
  /** Código interno sem o "#", gerado pelo backend (ex.: "Y5ZQC"). O cliente
   * o cita para a loja; a tela mostra "Cód: #Y5ZQC". */
  code: string;
  name: string;
  category: string;
  /** Subcategoria dentro da categoria (ex.: "Type-C" em "Cabos"), ou null.
   * Opcional porque a vitrine trata a resposta sem ela como produto sem
   * subcategoria. */
  subcategoryId?: string | null;
  subcategory?: string | null;
  /** Preço no Pix/dinheiro em centavos, com o desconto já aplicado (ex.: 4990 = R$ 49,90). */
  pixPrice: number;
  /** Preço base (sem desconto, o do cartão) em centavos, exibido com menos destaque. */
  basePrice: number;
  description: string | null;
  // O backend hoje exige foto no cadastro, mas a US-05 prevê produtos sem
  // foto; tratar como opcional evita quebrar a vitrine quando isso mudar.
  imageUrl: string | null;
  /** false quando o produto está esgotado: ele continua na vitrine, mas não
   * pode ir para o carrinho. O backend não manda a quantidade em estoque. */
  isAvailable: boolean;
};
