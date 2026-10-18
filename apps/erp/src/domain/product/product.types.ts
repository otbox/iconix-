export interface Product {
  id: string;
  name: string;
  category: string; // nome da categoria
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice: number; // centavos; preço no cartão
  costPrice: number; // centavos
  description: string | null;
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
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: string; // nome da categoria
  cashPrice?: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice?: number; // centavos; preço no cartão
  costPrice?: number; // centavos
  description?: string;
  isActiveInCatalog?: boolean; // só disponível em update
  image?: File;
}
