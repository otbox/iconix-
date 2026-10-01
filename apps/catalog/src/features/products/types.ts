// Formato devolvido por GET /api/v1/catalog/products (CatalogProductDto no
// backend): só o que o cliente final pode ver, sem dados internos do ERP.
export type CatalogProduct = {
  id: string;
  name: string;
  category: string;
  /** Preço de venda em centavos (ex.: 4990 = R$ 49,90). */
  sellingPrice: number;
  description: string | null;
  // O backend hoje exige foto no cadastro, mas a US-05 prevê produtos sem
  // foto; tratar como opcional evita quebrar a vitrine quando isso mudar.
  imageUrl: string | null;
};
