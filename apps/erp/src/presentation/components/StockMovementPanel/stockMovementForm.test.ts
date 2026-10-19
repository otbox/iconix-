import { describe, expect, it } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  findProductByExactCode,
  findProductsByCode,
  formatPercent,
  formatUnits,
  getProductCodeLabel,
  getQuantityLabel,
  getReasonSuggestions,
  OPERATION_TAB,
  parseExpiry,
  validateMovementForm,
  type MovementFormValues,
  type PanelProduct,
} from './stockMovementForm.js';

function makePanelProduct(
  name: string,
  sku: string,
  barcode: string | null,
): PanelProduct {
  return {
    product: { id: sku, name } as Product,
    extras: {
      brand: null,
      variant: null,
      sku,
      barcode,
      originalPrice: null,
      isBestSeller: false,
    },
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
  it('acha pelo EAN, pelo SKU com ou sem "#" e pelo nome sem acento', () => {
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

  it('mostra o EAN e o nome no campo, ou o SKU sem EAN', () => {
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

describe('tipos e sentidos', () => {
  it('a quebra fica na aba de ajuste, separada do ajuste manual', () => {
    expect(OPERATION_TAB.breakage).toBe('adjustment');
    expect(getQuantityLabel('breakage', null)).toBe('Quantidade a Remover');
    expect(getReasonSuggestions('breakage', null)).toContain(
      'Embalagem violada',
    );
  });

  it('a quantidade segue o sentido do ajuste e da devolução', () => {
    expect(getQuantityLabel('adjustment', 'out')).toBe('Quantidade a Remover');
    expect(getQuantityLabel('adjustment', 'in')).toBe('Quantidade a Adicionar');
    expect(getQuantityLabel('return', 'in')).toBe('Quantidade a Adicionar');
    expect(getQuantityLabel('return', 'out')).toBe('Quantidade a Remover');
    expect(getQuantityLabel('inventory', null)).toBe('Quantidade Contada');
    expect(getReasonSuggestions('return', 'out')).toContain('Pedido errado');
    expect(getReasonSuggestions('purchase', null)).toEqual([]);
  });
});

describe('validateMovementForm', () => {
  const valid: MovementFormValues = {
    operation: 'purchase',
    direction: null,
    stock: PILHA_STOCK,
    invoiceNumber: '004812',
    supplierId: 'distrib-eletrica',
    date: '2026-10-05',
    today: '2026-10-05',
    quantityText: '56',
    unitCostText: '8,20',
    expiryText: '12/2026',
  };

  it('aceita a compra preenchida', () => {
    expect(validateMovementForm(valid)).toEqual({});
  });

  it('pede o produto, a quantidade e, na compra, a NF e o fornecedor', () => {
    expect(
      validateMovementForm({
        ...valid,
        stock: null,
        invoiceNumber: '',
        supplierId: '',
        quantityText: '0',
      }),
    ).toEqual({
      product: 'Escolha o produto pelo código de barras, SKU ou nome.',
      invoiceNumber: 'Informe o número da NF-e.',
      supplier: 'Escolha o fornecedor.',
      quantity: 'Informe uma quantidade inteira maior que zero.',
    });
  });

  it('não pede NF fora da compra e aceita zero contado no inventário', () => {
    expect(
      validateMovementForm({
        ...valid,
        operation: 'inventory',
        invoiceNumber: '',
        supplierId: '',
        quantityText: '0',
      }),
    ).toEqual({});
  });

  it('recusa ajuste maior que o estoque, data futura e formatos errados', () => {
    expect(
      validateMovementForm({
        ...valid,
        operation: 'adjustment',
        quantityText: '5',
        date: '2026-10-06',
        unitCostText: 'oito',
        expiryText: '2026',
      }),
    ).toEqual({
      quantity: 'O ajuste não pode tirar mais do que o estoque atual (4 un).',
      date: 'A data não pode ser depois de hoje.',
      unitCost: 'Informe um custo válido, como 8,20.',
      expiry: 'Informe a validade como mês/ano, por exemplo 12/2026.',
    });
  });

  it('recusa quebra e devolução ao fornecedor maiores que o estoque, mas não o ajuste que soma', () => {
    const fiveUnits = { ...valid, quantityText: '5' };
    expect(
      validateMovementForm({ ...fiveUnits, operation: 'breakage' }).quantity,
    ).toBe('A quebra não pode tirar mais do que o estoque atual (4 un).');
    expect(
      validateMovementForm({
        ...fiveUnits,
        operation: 'return',
        direction: 'out',
      }).quantity,
    ).toBe('A devolução não pode tirar mais do que o estoque atual (4 un).');
    expect(
      validateMovementForm({
        ...fiveUnits,
        operation: 'adjustment',
        direction: 'in',
      }),
    ).toEqual({});
  });

  it('aceita só números na NF-e', () => {
    expect(
      validateMovementForm({ ...valid, invoiceNumber: '1234567890' })
        .invoiceNumber,
    ).toBe('Use só os números da NF-e, até 9 dígitos.');
  });
});
