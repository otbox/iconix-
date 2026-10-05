export const PRODUCT_CATEGORIES = [
  'Alimentos',
  'Bebidas',
  'Limpeza',
  'Higiene e Beleza',
  'Vestuário',
  'Eletrônicos',
  'Papelaria',
  'Outros',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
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
  category: ProductCategory;
  sellingPrice: number; // centavos
  costPrice?: number; // centavos
  description?: string;
  image: File;
}

export interface UpdateProductPayload {
  name?: string;
  category?: ProductCategory;
  sellingPrice?: number; // centavos
  costPrice?: number; // centavos
  description?: string;
  isActiveInCatalog?: boolean; // só disponível em update
  image?: File;
}
