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

/**
 * Produto do código de barras ou do código interno lido (#308). O backend
 * responde 404 quando nenhum produto tem o código.
 */
export async function fetchProductByCode(code: string): Promise<Product> {
  const res = await requestBackend(
    `/api/v1/products/by-code/${encodeURIComponent(code)}`,
  );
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
  if (payload.collection) form.append('collection', payload.collection);
  // O multipart só leva texto: a lista vai como JSON.
  if (payload.highlights?.length)
    form.append('highlights', JSON.stringify(payload.highlights));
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
  if (payload.supplierId) form.append('supplierId', payload.supplierId);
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
  if (payload.collection !== undefined)
    form.append('collection', payload.collection);
  if (payload.highlights !== undefined)
    form.append('highlights', JSON.stringify(payload.highlights));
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
  if (payload.supplierId !== undefined)
    form.append('supplierId', payload.supplierId);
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

/** Acrescenta uma foto adicional; devolve o produto com todas as fotos. */
export async function addProductImage(
  productId: string,
  image: File,
): Promise<Product> {
  const form = new FormData();
  form.append('image', image);
  const res = await requestBackend(`/api/v1/products/${productId}/images`, {
    method: 'POST',
    body: form,
  });
  return res.json();
}

/** Remove uma foto adicional (e o arquivo dela no storage). */
export async function deleteProductImage(
  productId: string,
  imageId: string,
): Promise<void> {
  await requestBackend(`/api/v1/products/${productId}/images/${imageId}`, {
    method: 'DELETE',
  });
}
