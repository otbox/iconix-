import { describe, expect, it } from 'vitest';
import { Product } from '../entities/product.entity.js';
import { CatalogProductDto } from './catalog-product.dto.js';

function buildProduct(stockQuantity: number): Product {
  return Object.assign(new Product(), {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Café Torrado 500g',
    category: 'Alimentos',
    basePrice: 1650,
    pixDiscountPercent: 10,
    description: null,
    imageUrl: 'http://localhost:9000/iconix-product-images/cafe.png',
    stockQuantity,
    isFeatured: false,
  });
}

describe('CatalogProductDto.fromProduct', () => {
  it.each([
    ['há saldo', 12, true],
    ['resta 1 unidade', 1, true],
    ['o saldo é zero', 0, false],
    ['o saldo é negativo (venda sem estoque)', -3, false],
  ])('isAvailable quando %s', (_, stockQuantity, isAvailable) => {
    expect(CatalogProductDto.fromProduct(buildProduct(stockQuantity))).toEqual(
      expect.objectContaining({ isAvailable }),
    );
  });

  it('expõe o preço base e o preço Pix com o desconto aplicado', () => {
    expect(CatalogProductDto.fromProduct(buildProduct(12))).toEqual(
      expect.objectContaining({ basePrice: 1650, pixPrice: 1485 }),
    );
  });

  it('não expõe o custo, o desconto nem os nomes antigos de preço', () => {
    const dto = CatalogProductDto.fromProduct(buildProduct(12));
    for (const field of [
      'costPrice',
      'pixDiscountPercent',
      'pixDiscountAmount',
      'cashPrice',
      'cardPrice',
    ]) {
      expect(dto).not.toHaveProperty(field);
    }
  });

  it('expõe a coleção e as características, com null e [] sem dados', () => {
    expect(
      CatalogProductDto.fromProduct(
        Object.assign(buildProduct(12), {
          collection: 'Coleção Essencial',
          highlights: ['Torra média'],
        }),
      ),
    ).toMatchObject({
      collection: 'Coleção Essencial',
      highlights: ['Torra média'],
    });
    expect(
      CatalogProductDto.fromProduct(
        Object.assign(buildProduct(12), { collection: null, highlights: [] }),
      ),
    ).toMatchObject({ collection: null, highlights: [] });
  });

  it('expõe as URLs das fotos, a principal primeiro', () => {
    const product = Object.assign(buildProduct(12), {
      extraImages: [{ id: 'x', url: 'http://x/2.png', position: 1 }],
    });
    expect(CatalogProductDto.fromProduct(product).images).toEqual([
      'http://localhost:9000/iconix-product-images/cafe.png',
      'http://x/2.png',
    ]);
  });

  it('expõe o destaque na vitrine', () => {
    const featured = Object.assign(buildProduct(12), { isFeatured: true });
    expect(CatalogProductDto.fromProduct(featured).isFeatured).toBe(true);
    expect(CatalogProductDto.fromProduct(buildProduct(12)).isFeatured).toBe(
      false,
    );
  });

  it('não expõe a quantidade em estoque', () => {
    expect(CatalogProductDto.fromProduct(buildProduct(12))).not.toHaveProperty(
      'stockQuantity',
    );
  });
});
