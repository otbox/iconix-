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
  /** Coleção cadastrada no ERP ("Coleção Essencial"); null quando não há. */
  collection: string | null;
  /** Características da página do produto, na ordem do ERP; vazia quando não há. */
  highlights: string[];
  /** Preço no Pix/dinheiro em centavos, com o desconto já aplicado (ex.: 4990 = R$ 49,90). */
  pixPrice: number;
  /** Preço base (sem desconto, o do cartão) em centavos, exibido com menos destaque. */
  basePrice: number;
  /** Preço base normal (o "de" no cartão), em centavos, só enquanto a
   * promoção vale; null (ou ausente, em resposta antiga) fora dela. Na
   * promoção, pixPrice e basePrice já são os promocionais. */
  originalPrice?: number | null;
  /** Preço Pix normal (o "de" do preço em destaque), só durante a promoção. */
  originalPixPrice?: number | null;
  /** Fim da promoção vigente (ISO 8601, fim do último dia em São Paulo);
   * null fora dela. */
  promotionEndsAt?: string | null;
  description: string | null;
  // O backend hoje exige foto no cadastro, mas a US-05 prevê produtos sem
  // foto; tratar como opcional evita quebrar a vitrine quando isso mudar.
  imageUrl: string | null;
  /** Todas as fotos, a principal (a mesma de imageUrl) primeiro. */
  images: string[];
  /** false quando o produto está esgotado: ele continua na vitrine, mas não
   * pode ir para o carrinho. O backend não manda a quantidade em estoque. */
  isAvailable: boolean;
  /** true quando a loja marcou o produto como destaque no ERP: ele entra em
   * "Destaques da Semana" na vitrine sem filtro. O backend sempre manda;
   * ausente conta como fora do destaque. */
  isFeatured?: boolean;
};
