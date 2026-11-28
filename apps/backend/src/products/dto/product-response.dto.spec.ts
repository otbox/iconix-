import { describe, expect, it } from 'vitest';
import { Product } from '../entities/product.entity.js';
import { ProductResponseDto } from './product-response.dto.js';

function buildProduct(overrides: Partial<Product> = {}): Product {
  return Object.assign(new Product(), {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Café Torrado 500g',
    category: 'Alimentos',
    barcode: null,
    costPrice: 990,
    basePrice: 2090,
    pixDiscountPercent: 5,
    stockQuantity: 12,
    minStock: 10,
    idealStock: 40,
    location: null,
    sublocation: null,
    description: null,
    imageUrl: 'http://localhost:9000/iconix-product-images/cafe.png',
    imageKey: 'products/cafe.png',
    isActiveInCatalog: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
    ...overrides,
  });
}

describe('ProductResponseDto.fromProduct', () => {
  it('devolve o que está guardado e o que é calculado: preço Pix e desconto', () => {
    expect(ProductResponseDto.fromProduct(buildProduct(), 3)).toMatchObject({
      costPrice: 990,
      basePrice: 2090,
      pixDiscountPercent: 5,
      pixDiscountAmount: 104,
      pixPrice: 1986,
    });
  });

  it('sem desconto, o preço Pix é o preço base e o desconto é zero', () => {
    expect(
      ProductResponseDto.fromProduct(
        buildProduct({ pixDiscountPercent: 0 }),
        3,
      ),
    ).toMatchObject({ pixPrice: 2090, pixDiscountAmount: 0 });
  });

  it('com mínimo próprio, devolve o dele nos dois campos', () => {
    expect(ProductResponseDto.fromProduct(buildProduct(), 3)).toMatchObject({
      minStock: 10,
      productMinStock: 10,
    });
  });

  it('sem mínimo próprio, o minStock é o padrão da loja', () => {
    expect(
      ProductResponseDto.fromProduct(buildProduct({ minStock: null }), 3),
    ).toMatchObject({ minStock: 3, productMinStock: null });
  });

  it('não devolve os nomes antigos de preço', () => {
    const dto = ProductResponseDto.fromProduct(buildProduct(), 3);
    expect(dto).not.toHaveProperty('cashPrice');
    expect(dto).not.toHaveProperty('cardPrice');
  });
});
