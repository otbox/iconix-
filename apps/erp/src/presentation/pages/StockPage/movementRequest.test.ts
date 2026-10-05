import { describe, expect, it } from 'vitest';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  adjustmentRequest,
  describeMovementRequest,
  entryRequest,
  inventoryRequest,
  newMovementRequest,
  restockRequest,
} from './movementRequest.js';

const PILHA: StockItem = {
  productId: 'pilha',
  currentStock: 4,
  minStock: 20,
  idealStock: 60,
  unit: 'un',
  locationId: 'corredores',
  location: 'Corredor A-02',
  sublocation: 'Gaveta 01 (Balcão)',
  lastEntry: null,
};

describe('pedidos ao painel Nova Entrada & Movimentação', () => {
  it('"Repor" abre a entrada da Pilha AA com o que falta até o ideal', () => {
    expect(restockRequest(PILHA)).toEqual({
      tab: 'entry',
      operation: 'purchase',
      productId: 'pilha',
      quantity: 56,
    });
  });

  it('"+ Entrada" e "Ajuste" abrem cada um na sua aba, com o produto', () => {
    expect(entryRequest('cafe')).toEqual({
      tab: 'entry',
      operation: 'purchase',
      productId: 'cafe',
      quantity: null,
    });
    expect(adjustmentRequest('cafe')).toEqual({
      tab: 'adjustment',
      operation: 'adjustment',
      productId: 'cafe',
      quantity: null,
    });
  });

  it('F6 abre sem produto, e o Balanço abre no Inventário Geral', () => {
    expect(newMovementRequest()).toMatchObject({
      tab: 'entry',
      productId: null,
    });
    expect(inventoryRequest()).toEqual({
      tab: 'adjustment',
      operation: 'inventory',
      productId: null,
      quantity: null,
    });
  });

  it('descreve o pedido para o aviso "Em breve"', () => {
    expect(describeMovementRequest(restockRequest(PILHA), 'Pilha AA')).toBe(
      'Repor Pilha AA com +56 até o ideal',
    );
    expect(describeMovementRequest(entryRequest('cafe'), 'Café')).toBe(
      'Entrada de Café',
    );
    expect(describeMovementRequest(adjustmentRequest('cafe'), 'Café')).toBe(
      'Ajuste de Café',
    );
    expect(describeMovementRequest(newMovementRequest(), null)).toBe(
      'Nova Entrada / Ajuste',
    );
    expect(describeMovementRequest(inventoryRequest(), null)).toBe(
      'Balanço (Inventário Geral)',
    );
  });
});
