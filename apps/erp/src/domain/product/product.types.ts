export interface Product {
  id: string;
  name: string;
  category: string; // nome da categoria
  sellingPrice: number; // centavos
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
  sellingPrice: number; // centavos
  costPrice?: number; // centavos
  description?: string;
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: string; // nome da categoria
  sellingPrice?: number; // centavos
  costPrice?: number; // centavos
  description?: string;
  isActiveInCatalog?: boolean; // só disponível em update
  image?: File;
}
