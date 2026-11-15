// Formato devolvido por GET /api/v1/catalog/products (CatalogProductDto no
// backend): só o que o cliente final pode ver, sem dados internos do ERP.
export type CatalogProduct = {
  id: string;
  /** Código interno sem o "#", gerado pelo backend (ex.: "Y5ZQC"). O cliente
   * o cita para a loja; a tela mostra "Cód: #Y5ZQC". */
  code: string;
  name: string;
  category: string;
  /** Preço à vista (Pix/dinheiro) em centavos (ex.: 4990 = R$ 49,90). */
  cashPrice: number;
  /** Preço no cartão em centavos, sempre exibido com menos destaque. */
  cardPrice: number;
  description: string | null;
  // O backend hoje exige foto no cadastro, mas a US-05 prevê produtos sem
  // foto; tratar como opcional evita quebrar a vitrine quando isso mudar.
  imageUrl: string | null;
  /** false quando o produto está esgotado: ele continua na vitrine, mas não
   * pode ir para o carrinho. O backend não manda a quantidade em estoque. */
  isAvailable: boolean;
};
