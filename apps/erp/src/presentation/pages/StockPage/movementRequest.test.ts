import { describe, expect, it } from 'vitest';
import type { StockItem } from '../../../domain/stock/stock.types.js';
import {
  inventoryRequest,
  newMovementRequest,
  productMovementRequest,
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
      operation: 'purchase',
      productId: 'pilha',
      quantity: 56,
    });
  });

  it('"Movimentar" abre na compra, com o produto', () => {
    expect(productMovementRequest('cafe')).toEqual({
      operation: 'purchase',
      productId: 'cafe',
      quantity: null,
    });
  });

  it('F6 abre sem produto, e o Balanço abre no Inventário Geral', () => {
    expect(newMovementRequest()).toMatchObject({
      productId: null,
    });
    expect(inventoryRequest()).toEqual({
      operation: 'inventory',
      productId: null,
      quantity: null,
    });
  });
});
