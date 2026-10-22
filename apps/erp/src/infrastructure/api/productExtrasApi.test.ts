import { describe, expect, it } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { getDiscountPercent } from '../../domain/product/productBadge.js';
import { getProductExtras } from './productExtrasApi.js';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    name: 'Produto',
    category: 'Outros',
    cashPrice: 1000,
    cardPrice: 1100,
    costPrice: 500,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    code: 'K7P2Q',
    barcode: null,
    imageKey: 'foto.jpg',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

const PILHA = makeProduct({
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  cashPrice: 1590,
  costPrice: 820,
});

describe('campos extras provisórios', () => {
  it('a Pilha AA recebe a marca e o detalhe do Figma', () => {
    expect(getProductExtras(PILHA)).toEqual({
      brand: 'PowerMax',
      variant: 'Longa Duração',
      originalPrice: null,
      isBestSeller: false,
    });
  });

  it('acha pelos nomes das duas telas, sem acento, maiúscula nem espaço a mais', () => {
    expect(
      getProductExtras(makeProduct({ name: 'Tricô Acolhedor' })).brand,
    ).toBe('Malhas Sul');
    expect(
      getProductExtras(makeProduct({ name: 'Trico Acolhedor Tam M/G' })).brand,
    ).toBe('Malhas Sul');
    expect(
      getProductExtras(makeProduct({ name: '  RELOGIO minimalista   couro ' }))
        .brand,
    ).toBe('Nordic Studio');
    expect(
      getProductExtras(makeProduct({ name: 'Relógio Simples Minimalista' }))
        .brand,
    ).toBe('Nordic Studio');
  });

  it('a Caixinha fica em promoção de R$ 119,90 pelo preço à vista real', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT Portátil',
      cashPrice: 9990,
    });
    const extras = getProductExtras(caixinha);

    expect(extras.originalPrice).toBe(11990);
    expect(getDiscountPercent(extras.originalPrice, caixinha.cashPrice)).toBe(
      17,
    );
  });

  it('não vira promoção se o preço real passou do preço "de" do exemplo', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT',
      cashPrice: 12990,
    });

    expect(getProductExtras(caixinha).originalPrice).toBeNull();
  });

  it('produto fora do Figma fica sem marca, detalhe nem promoção', () => {
    const caneta = makeProduct({ name: 'Caneta Azul', category: 'Papelaria' });

    expect(getProductExtras(caneta)).toEqual({
      brand: null,
      variant: null,
      originalPrice: null,
      isBestSeller: false,
    });
  });

  it('o campo que o backend mandar vale no lugar do provisório, mesmo null', () => {
    const fromBackend = {
      ...PILHA,
      brand: null,
    } as Product;

    const extras = getProductExtras(fromBackend);

    expect(extras.brand).toBeNull();
    // O que o backend ainda não mandou continua vindo do exemplo.
    expect(extras.variant).toBe('Longa Duração');
  });

  it('Mais Vendido null do backend fica no provisório', () => {
    const fromBackend = { ...PILHA, isBestSeller: null } as unknown as Product;

    expect(getProductExtras(fromBackend).isBestSeller).toBe(false);
  });
});
