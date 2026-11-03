import { describe, expect, it } from 'vitest';
import { Product } from '../entities/product.entity.js';
import { CatalogProductDto } from './catalog-product.dto.js';

function buildProduct(stockQuantity: number): Product {
  return Object.assign(new Product(), {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Café Torrado 500g',
    category: 'Alimentos',
    cashPrice: 1500,
    cardPrice: 1650,
    description: null,
    imageUrl: 'http://localhost:9000/iconix-product-images/cafe.png',
    stockQuantity,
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

  it('não expõe a quantidade em estoque', () => {
    expect(CatalogProductDto.fromProduct(buildProduct(12))).not.toHaveProperty(
      'stockQuantity',
    );
  });
});
