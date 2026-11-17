export interface Product {
  id: string;
  /** Código interno sem o "#", gerado pelo backend, ex.: "Y5ZQC". */
  code: string;
  name: string;
  category: string; // nome da categoria
  /** Marca, ex.: "PowerMax". Null quando o produto não tem. */
  brand: string | null;
  /** Detalhe ou variação, ex.: "Longa Duração". Null quando não tem. */
  variant: string | null;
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
  /** Em "Destaques da Semana" na vitrine do catálogo (só se estiver nele). */
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductPayload {
  name: string;
  category: string; // nome da categoria
  brand?: string; // sem ela, o produto fica sem marca
  variant?: string; // sem ele, o produto fica sem detalhe
  basePrice: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent?: number; // % de desconto no Pix; o backend grava 0 sem ele
  costPrice?: number; // centavos
  /** Saldo do cadastro; o backend o registra no histórico como "initial". */
  stockQuantity?: number;
  /** Abaixo dele o produto é "estoque baixo"; o backend grava 0 sem ele. */
  minStock?: number;
  description?: string;
  barcode?: string;
  isFeatured?: boolean; // sem ele, o produto nasce fora do destaque
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: string; // nome da categoria
  brand?: string; // texto vazio apaga a marca
  variant?: string; // texto vazio apaga o detalhe
  basePrice?: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent?: number; // % de desconto no Pix; 0 tira o desconto
  costPrice?: number; // centavos
  minStock?: number;
  description?: string;
  barcode?: string; // texto vazio apaga o código de barras
  isActiveInCatalog?: boolean; // só disponível em update
  isFeatured?: boolean;
  image?: File;
}
