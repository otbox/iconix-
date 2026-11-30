import { describe, expect, it } from 'vitest';
import { Product } from '../entities/product.entity.js';
import { ProductResponseDto } from './product-response.dto.js';

function buildProduct(overrides: Partial<Product> = {}): Product {
  return Object.assign(new Product(), {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Café Torrado 500g',
    category: 'Alimentos',
    brand: 'Fazenda Caparaó',
    variant: null,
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
    isFeatured: false,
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

  it('devolve a marca e o detalhe, com null quando não há', () => {
    expect(ProductResponseDto.fromProduct(buildProduct(), 3)).toMatchObject({
      brand: 'Fazenda Caparaó',
      variant: null,
    });
  });

  it('devolve as fotos com a principal primeiro e as adicionais na ordem', () => {
    const dto = ProductResponseDto.fromProduct(
      buildProduct({
        extraImages: [
          { id: 'b', url: 'http://x/b.png', position: 2 },
          { id: 'a', url: 'http://x/a.png', position: 1 },
        ] as Product['extraImages'],
      }),
      3,
    );
    expect(dto.images).toEqual([
      {
        id: null,
        url: 'http://localhost:9000/iconix-product-images/cafe.png',
        isMain: true,
      },
      { id: 'a', url: 'http://x/a.png', isMain: false },
      { id: 'b', url: 'http://x/b.png', isMain: false },
    ]);
  });

  it('sem fotos adicionais, devolve só a principal', () => {
    expect(
      ProductResponseDto.fromProduct(buildProduct(), 3).images,
    ).toHaveLength(1);
  });

  it('devolve o destaque na vitrine', () => {
    expect(
      ProductResponseDto.fromProduct(buildProduct({ isFeatured: true }), 3),
    ).toMatchObject({ isFeatured: true });
    expect(ProductResponseDto.fromProduct(buildProduct(), 3)).toMatchObject({
      isFeatured: false,
    });
  });

  it('não devolve os nomes antigos de preço', () => {
    const dto = ProductResponseDto.fromProduct(buildProduct(), 3);
    expect(dto).not.toHaveProperty('cashPrice');
    expect(dto).not.toHaveProperty('cardPrice');
  });
});
