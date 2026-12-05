import { describe, expect, it } from 'vitest';
import { findRejectedFields } from '../../../application/product/productSaveError.js';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { matchesProductSearch } from '../../pages/ProductsPage/productSearch.js';
import { buildProductChanges, toProductFormText } from './productEdit.js';
import { validateProductField } from './productFormValidation.js';

const PILHA: Product = {
  id: 'pilha',
  code: 'EL012',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  subcategoryId: null,
  subcategory: null,
  brand: 'PowerMax',
  variant: null,
  collection: null,
  highlights: [],
  basePrice: 1749,
  pixDiscountPercent: 0,
  pixPrice: 1749,
  pixDiscountAmount: 0,
  costPrice: 820,
  minStock: 0,
  description: null,
  barcode: null,
  imageUrl: '',
  imageKey: '',
  images: [],
  isActiveInCatalog: true,
  isFeatured: false,
  createdAt: '2026-10-01T12:00:00.000Z',
  updatedAt: '2026-10-01T12:00:00.000Z',
};

function edited(changes: Partial<Parameters<typeof buildProductChanges>[1]>) {
  return {
    name: PILHA.name,
    category: PILHA.category,
    subcategoryId: '',
    brand: 'PowerMax',
    variant: '',
    collection: '',
    highlights: [],
    basePrice: PILHA.basePrice,
    pixDiscountPercent: 0,
    costPrice: PILHA.costPrice,
    minStock: 0,
    barcode: '',
    description: '',
    isActiveInCatalog: true,
    isFeatured: false,
    supplierId: '',
    image: null,
    ...changes,
  };
}

describe('marca e detalhe no formulário (#216)', () => {
  it('abre a edição com a marca do produto e o detalhe vazio', () => {
    expect(toProductFormText(PILHA)).toMatchObject({
      brand: 'PowerMax',
      variant: '',
    });
  });

  it('o PATCH leva só o que mudou: sem mudança, nada vai', () => {
    expect(buildProductChanges(PILHA, edited({}))).toEqual({});
    expect(
      buildProductChanges(PILHA, edited({ variant: 'Longa Duração' })),
    ).toEqual({ variant: 'Longa Duração' });
  });

  it('marca apagada vai como texto vazio, que o backend grava null', () => {
    expect(buildProductChanges(PILHA, edited({ brand: '' }))).toEqual({
      brand: '',
    });
  });

  it('a busca da lista encontra pela marca e pelo detalhe reais', () => {
    expect(matchesProductSearch(PILHA, 'powermax')).toBe(true);
    expect(
      matchesProductSearch({ ...PILHA, variant: 'Longa Duração' }, 'duracao'),
    ).toBe(true);
    expect(matchesProductSearch(PILHA, 'deskcare')).toBe(false);
  });

  it('recusa no formulário marca acima de 60 caracteres', () => {
    expect(
      validateProductField('brand', {
        image: null,
        name: 'x',
        category: 'x',
        brand: 'M'.repeat(61),
        variant: '',
        collection: '',
        highlights: [],
        pricing: {} as never,
        stockQuantity: '',
        minStock: '',
        barcode: '',
      }),
    ).toBe('Use até 60 caracteres');
  });

  it('o 400 que cita só a marca ou o detalhe vira aviso no campo', () => {
    const error = new BackendRequestError(
      400,
      '/api/v1/products',
      'brand must be shorter than or equal to 60 characters',
    );
    expect(findRejectedFields(error)).toEqual(['brand']);
  });

  it('o 400 que cita outro campo junto fica na mensagem geral', () => {
    const error = new BackendRequestError(
      400,
      '/api/v1/products',
      'variant must be shorter than or equal to 60 characters basePrice must be a positive number',
    );
    expect(findRejectedFields(error)).toBeNull();
    expect(
      findRejectedFields(new BackendRequestError(500, '/api/v1/products')),
    ).toBeNull();
  });

  it('recusa no formulário característica acima de 80 caracteres', () => {
    expect(
      validateProductField('highlights', {
        image: null,
        name: 'x',
        category: 'x',
        brand: '',
        variant: '',
        collection: '',
        highlights: ['ok', 'H'.repeat(81), ''],
        pricing: {} as never,
        stockQuantity: '',
        minStock: '',
        barcode: '',
      }),
    ).toBe('Cada característica tem até 80 caracteres');
  });

  it('as características mudam de ordem: o PATCH leva a lista nova', () => {
    const product = { ...PILHA, highlights: ['a', 'b'] };
    expect(
      buildProductChanges(product, edited({ highlights: ['b', 'a'] })),
    ).toEqual({ highlights: ['b', 'a'] });
    expect(
      buildProductChanges(product, edited({ highlights: ['a', 'b'] })),
    ).toEqual({});
  });
});
