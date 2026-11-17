import type {
  CreateProductPayload,
  Product,
  UpdateProductPayload,
} from '../../domain/product/product.types.js';
import { requestBackend } from './backendApi.js';

export async function fetchProducts(): Promise<Product[]> {
  const res = await requestBackend('/api/v1/products');
  return res.json();
}

export async function createProduct(
  payload: CreateProductPayload,
): Promise<Product> {
  const form = new FormData();
  form.append('name', payload.name);
  form.append('category', payload.category);
  if (payload.brand) form.append('brand', payload.brand);
  if (payload.variant) form.append('variant', payload.variant);
  form.append('basePrice', String(payload.basePrice));
  if (payload.pixDiscountPercent !== undefined)
    form.append('pixDiscountPercent', String(payload.pixDiscountPercent));
  if (payload.costPrice !== undefined)
    form.append('costPrice', String(payload.costPrice));
  if (payload.stockQuantity)
    form.append('stockQuantity', String(payload.stockQuantity));
  if (payload.minStock) form.append('minStock', String(payload.minStock));
  if (payload.description) form.append('description', payload.description);
  if (payload.barcode) form.append('barcode', payload.barcode);
  if (payload.isFeatured) form.append('isFeatured', 'true');
  form.append('image', payload.image);

  const res = await requestBackend('/api/v1/products', {
    method: 'POST',
    body: form,
  });
  return res.json();
}

export async function updateProduct(
  id: string,
  payload: UpdateProductPayload,
): Promise<Product> {
  const form = new FormData();
  if (payload.name !== undefined) form.append('name', payload.name);
  if (payload.category !== undefined) form.append('category', payload.category);
  if (payload.brand !== undefined) form.append('brand', payload.brand);
  if (payload.variant !== undefined) form.append('variant', payload.variant);
  if (payload.basePrice !== undefined)
    form.append('basePrice', String(payload.basePrice));
  if (payload.pixDiscountPercent !== undefined)
    form.append('pixDiscountPercent', String(payload.pixDiscountPercent));
  if (payload.costPrice !== undefined)
    form.append('costPrice', String(payload.costPrice));
  if (payload.minStock !== undefined)
    form.append('minStock', String(payload.minStock));
  if (payload.description !== undefined)
    form.append('description', payload.description);
  if (payload.barcode !== undefined) form.append('barcode', payload.barcode);
  if (payload.isActiveInCatalog !== undefined)
    form.append('isActiveInCatalog', String(payload.isActiveInCatalog));
  if (payload.isFeatured !== undefined)
    form.append('isFeatured', String(payload.isFeatured));
  if (payload.image) form.append('image', payload.image);

  const res = await requestBackend(`/api/v1/products/${id}`, {
    method: 'PATCH',
    body: form,
  });
  return res.json();
}

export async function deleteProduct(id: string): Promise<void> {
  await requestBackend(`/api/v1/products/${id}`, { method: 'DELETE' });
}
