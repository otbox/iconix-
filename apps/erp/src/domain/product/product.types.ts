export interface Product {
  id: string;
  /** Código interno sem o "#", gerado pelo backend, ex.: "Y5ZQC". */
  code: string;
  name: string;
  category: string; // nome da categoria
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice: number; // centavos; preço no cartão
  costPrice: number; // centavos
  /** Abaixo dele o produto é "estoque baixo". O saldo vem da tela de Estoque. */
  minStock: number;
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
  /** Saldo do cadastro; o backend o registra no histórico como "initial". */
  stockQuantity?: number;
  /** Abaixo dele o produto é "estoque baixo"; o backend grava 0 sem ele. */
  minStock?: number;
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
  minStock?: number;
  description?: string;
  barcode?: string; // texto vazio apaga o código de barras
  isActiveInCatalog?: boolean; // só disponível em update
  image?: File;
}
