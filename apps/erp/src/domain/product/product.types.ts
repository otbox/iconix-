export interface Product {
  id: string;
  /** Código interno sem o "#", gerado pelo backend, ex.: "Y5ZQC". */
  code: string;
  name: string;
  category: string; // nome da categoria
  /** Subcategoria (da mesma categoria) ou null quando o produto não tem. */
  subcategoryId: string | null;
  /** Nome da subcategoria, que o backend devolve junto. */
  subcategory: string | null;
  /** Centavos; preço base, sem desconto: o que o cliente paga no cartão. */
  basePrice: number;
  /** Desconto do Pix sobre o preço base, em % (0 = sem desconto). */
  pixDiscountPercent: number;
  /** Centavos; preço no Pix/dinheiro, calculado pelo backend (não é enviado). */
  pixPrice: number;
  /** Centavos; desconto do Pix (preço base − preço Pix), calculado pelo backend. */
  pixDiscountAmount: number;
  costPrice: number; // centavos
  /** Abaixo dele o produto é "estoque baixo". O saldo vem da tela de Estoque. */
  minStock: number;
  description: string | null;
  /** EAN-13 (ou EAN-8, UPC-A, GTIN-14). Null quando o produto não tem. */
  barcode: string | null;
  imageUrl: string;
  imageKey: string;
  isActiveInCatalog: boolean;
  /**
   * Fornecedor do produto (#306) e o nome dele, null quando não tem. O
   * backend sempre manda; opcionais só para os dados de teste anteriores.
   */
  supplierId?: string | null;
  supplierName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductPayload {
  name: string;
  category: string; // nome da categoria
  subcategoryId?: string; // sem ele, o produto fica só com a categoria
  basePrice: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent?: number; // % de desconto no Pix; o backend grava 0 sem ele
  costPrice?: number; // centavos
  /** Saldo do cadastro; o backend o registra no histórico como "initial". */
  stockQuantity?: number;
  /** Abaixo dele o produto é "estoque baixo"; o backend grava 0 sem ele. */
  minStock?: number;
  description?: string;
  barcode?: string;
  /** Fornecedor cadastrado (GET /api/v1/suppliers); sem ele, nenhum. */
  supplierId?: string;
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: string; // nome da categoria
  subcategoryId?: string; // texto vazio tira a subcategoria
  basePrice?: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent?: number; // % de desconto no Pix; 0 tira o desconto
  costPrice?: number; // centavos
  minStock?: number;
  description?: string;
  barcode?: string; // texto vazio apaga o código de barras
  isActiveInCatalog?: boolean; // só disponível em update
  supplierId?: string; // texto vazio tira o fornecedor
  image?: File;
}
