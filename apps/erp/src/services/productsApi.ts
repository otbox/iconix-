import { requestBackend } from './backendApi.js';

const PRODUCTS_PATH = '/api/v1/products';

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

export interface Product {
  id: string;
  name: string;
  category: (typeof PRODUCT_CATEGORIES)[number];
  sellingPrice: number;
  costPrice: number;
  description: string | null;
  imageUrl: string;
  imageKey: string;
  isActiveInCatalog: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function createProduct(data: FormData): Promise<Product> {
  const response = await requestBackend(PRODUCTS_PATH, {
    method: 'POST',
    body: data,
  });

  return response.json() as Promise<Product>;
}
