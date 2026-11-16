import { describe, expect, it } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  findProductByExactCode,
  findProductsByCode,
  formatPercent,
  formatUnits,
  getProductCodeLabel,
  parseExpiry,
  validateMovementForm,
  type MovementFormValues,
  type PanelProduct,
} from './stockMovementForm.js';
import { toPricingState } from '../PricingFields/pricingForm.js';

function makePanelProduct(
  name: string,
  code: string,
  barcode: string | null,
): PanelProduct {
  return {
    product: { id: code, name, code, barcode } as Product,
    stock: undefined,
  };
}

const pilha = makePanelProduct(
  'Pilha AA Alcalina 4un',
  'EL-012',
  '7891033481023',
);
const caixinha = makePanelProduct(
  'Caixinha de Som BT',
  'EL-890',
  '7893322119011',
);
const cafe = makePanelProduct('Café Especial Moído 500g', 'AL-402', null);
const products = [caixinha, cafe, pilha];

const PILHA_STOCK: StockItem = {
  productId: 'EL-012',
  currentStock: 4,
  minStock: 20,
  idealStock: 60,
  unit: 'un',
  locationId: null,
  location: null,
  sublocation: null,
  lastEntry: null,
};

describe('busca do produto pelo código', () => {
  it('acha pelo EAN, pelo código com ou sem "#" e pelo nome sem acento', () => {
    expect(findProductByExactCode(products, '7891033481023')).toBe(pilha);
    expect(findProductByExactCode(products, '#el-012')).toBe(pilha);
    expect(findProductByExactCode(products, 'AL-402')).toBe(cafe);
    expect(findProductByExactCode(products, 'Pilha')).toBeUndefined();
    expect(findProductsByCode(products, 'moido')).toEqual([cafe]);
  });

  it('põe o código exato antes do que só contém o texto', () => {
    expect(findProductsByCode(products, 'el-')).toEqual([caixinha, pilha]);
    expect(findProductsByCode(products, 'EL-012')).toEqual([pilha]);
    expect(findProductsByCode(products, '   ')).toEqual([]);
  });

  it('mostra o EAN e o nome no campo, ou o código sem EAN', () => {
    expect(getProductCodeLabel(pilha)).toBe(
      '7891033481023 - Pilha AA Alcalina 4un',
    );
    expect(getProductCodeLabel(cafe)).toBe(
      '#AL-402 - Café Especial Moído 500g',
    );
  });
});

describe('formatos do painel', () => {
  it('escreve as quantidades e a margem como no Figma, com vírgula', () => {
    expect(formatUnits(4, 'un')).toBe('04 un');
    expect(formatUnits(60, 'un')).toBe('60 un');
    expect(formatPercent(48.427)).toBe('48,4%');
  });

  it('lê a validade como mês/ano', () => {
    expect(parseExpiry('12/2026')).toBe('2026-12');
    expect(parseExpiry('3/2027')).toBe('2027-03');
    expect(parseExpiry('')).toBeNull();
    expect(parseExpiry('13/2026')).toBeUndefined();
    expect(parseExpiry('2026-12')).toBeUndefined();
  });
});

describe('validateMovementForm', () => {
  const valid: MovementFormValues = {
    operation: 'purchase',
    stock: PILHA_STOCK,
    invoiceNumber: '004812',
    date: '2026-10-05',
    today: '2026-10-05',
    quantityText: '56',
    pricing: toPricingState({
      costPrice: 820,
      basePrice: 1590,
      pixDiscountPercent: 0,
    }),
    expiryText: '12/2026',
  };

  it('aceita a compra preenchida', () => {
    expect(validateMovementForm(valid)).toEqual({});
  });

  it('pede o produto e a quantidade; a NF-e e o fornecedor são opcionais (#258)', () => {
    expect(
      validateMovementForm({
        ...valid,
        stock: null,
        invoiceNumber: '',
        quantityText: '0',
      }),
    ).toEqual({
      product:
        'Escolha o produto pelo código de barras, código interno ou nome.',
      quantity: 'Informe uma quantidade inteira maior que zero.',
    });
  });

  it('não pede NF-e fora da compra', () => {
    expect(
      validateMovementForm({
        ...valid,
        operation: 'return',
        invoiceNumber: '',
      }),
    ).toEqual({});
  });

  it('não aceita quantidade zero', () => {
    expect(validateMovementForm({ ...valid, quantityText: '0' }).quantity).toBe(
      'Informe uma quantidade inteira maior que zero.',
    );
  });

  it('na compra, confere o preço e o desconto do Pix', () => {
    expect(
      validateMovementForm({
        ...valid,
        pricing: {
          ...valid.pricing,
          priceText: '',
          pixEnabled: true,
          pixDiscountText: '100',
        },
      }),
    ).toEqual({
      basePrice: 'Informe o preço no cartão (preço base)',
      pixDiscountPercent: 'O desconto máximo do Pix é 99,99%',
    });
  });

  it('fora da compra, o preço e o desconto não são conferidos, só o custo', () => {
    expect(
      validateMovementForm({
        ...valid,
        operation: 'return',
        pricing: { ...valid.pricing, priceText: '', costText: 'x' },
      }),
    ).toEqual({ costPrice: 'Informe um preço de custo válido, como 12,50' });
  });

  it('recusa ajuste maior que o estoque, data futura e formatos errados', () => {
    expect(
      validateMovementForm({
        ...valid,
        operation: 'adjustment',
        quantityText: '5',
        date: '2026-10-06',
        pricing: { ...valid.pricing, costText: 'oito' },
        expiryText: '2026',
      }),
    ).toEqual({
      quantity: 'O ajuste não pode tirar mais do que o estoque atual (4 un).',
      date: 'A data não pode ser depois de hoje.',
      costPrice: 'Informe um preço de custo válido, como 12,50',
      expiry: 'Informe a validade como mês/ano, por exemplo 12/2026.',
    });
  });

  it('aceita a compra sem NF-e', () => {
    expect(validateMovementForm({ ...valid, invoiceNumber: '' })).toEqual({});
  });

  it('aceita só números na NF-e', () => {
    expect(
      validateMovementForm({ ...valid, invoiceNumber: '1234567890' })
        .invoiceNumber,
    ).toBe('Use só os números da NF-e, até 9 dígitos.');
  });
});
