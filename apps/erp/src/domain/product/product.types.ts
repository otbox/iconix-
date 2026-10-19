export interface Product {
  id: string;
  /** Código interno sem o "#", gerado pelo backend, ex.: "Y5ZQC". */
  code: string;
  name: string;
  category: string; // nome da categoria
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice: number; // centavos; preço no cartão
  costPrice: number; // centavos
  description: string | null;
  /** EAN-13 (ou EAN-8, UPC-A, GTIN-14). Null quando o produto não tem. */
  barcode: string | null;
  imageUrl: string;
  imageKey: string;
  isActiveInCatalog: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductPayload {
  name: string;
  category: string; // nome da categoria
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice: number; // centavos; preço no cartão
  costPrice?: number; // centavos
  description?: string;
  barcode?: string;
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: string; // nome da categoria
  cashPrice?: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice?: number; // centavos; preço no cartão
  costPrice?: number; // centavos
  description?: string;
  barcode?: string; // texto vazio apaga o código de barras
  isActiveInCatalog?: boolean; // só disponível em update
  image?: File;
}
