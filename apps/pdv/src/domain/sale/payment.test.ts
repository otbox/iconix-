import { describe, expect, it } from 'vitest';
import type { CartLine } from './cart.js';
import {
  calculatePayment,
  priceLinesFor,
  subtotalFor,
  unitPriceFor,
} from './payment.js';
import type { PdvProduct } from './product.types.js';

// R$ 100 no Pix e no dinheiro, R$ 110 no cartão (o critério da #235).
const caixinha: PdvProduct = {
  id: 'p-1',
  name: 'Caixinha de Som',
  code: 'EL-890',
  barcode: null,
  detail: '',
  priceInCents: 10000,
  cardPriceInCents: 11000,
  stockQuantity: null,
};
const lines: CartLine[] = [{ product: caixinha, quantity: 2 }];

describe('calculatePayment', () => {
  it('confere o caso do Figma: 351,50 − 21,50 = 330,00 e troco de 20,00', () => {
    expect(
      calculatePayment({
        subtotalInCents: 35150,
        discountInCents: 2150,
        receivedInCents: 35000,
      }),
    ).toEqual({
      totalInCents: 33000,
      changeInCents: 2000,
      missingInCents: 0,
      discountError: null,
      canConfirm: true,
    });
  });

  it('valor exato não tem troco', () => {
    const result = calculatePayment({
      subtotalInCents: 35150,
      discountInCents: 0,
      receivedInCents: 35150,
    });

    expect(result.changeInCents).toBe(0);
    expect(result.canConfirm).toBe(true);
  });

  it('bloqueia e diz quanto falta quando o recebido é menor que o total', () => {
    const result = calculatePayment({
      subtotalInCents: 35150,
      discountInCents: 2150,
      receivedInCents: 30000,
    });

    expect(result.canConfirm).toBe(false);
    expect(result.missingInCents).toBe(3000);
    expect(result.changeInCents).toBe(0);
  });

  it('não confirma sem o valor recebido', () => {
    const result = calculatePayment({
      subtotalInCents: 1590,
      discountInCents: 0,
      receivedInCents: null,
    });

    expect(result.canConfirm).toBe(false);
    expect(result.missingInCents).toBe(1590);
  });

  it('recusa desconto maior que o subtotal e ignora ele no total', () => {
    const result = calculatePayment({
      subtotalInCents: 1590,
      discountInCents: 2000,
      receivedInCents: 5000,
    });

    expect(result.discountError).toBe(
      'O desconto não pode ser maior que o subtotal.',
    );
    expect(result.totalInCents).toBe(1590);
    expect(result.canConfirm).toBe(false);
  });

  it('não confirma com a sacola vazia', () => {
    expect(
      calculatePayment({
        subtotalInCents: 0,
        discountInCents: 0,
        receivedInCents: 0,
      }).canConfirm,
    ).toBe(false);
  });
});

describe('preço por forma de pagamento', () => {
  it('dinheiro e Pix cobram o preço Pix; cartão, o preço base', () => {
    expect(unitPriceFor('cash', caixinha)).toBe(10000);
    expect(unitPriceFor('pix', caixinha)).toBe(10000);
    expect(unitPriceFor('card', caixinha)).toBe(11000);
    expect(subtotalFor(lines, 'pix')).toBe(20000);
    expect(subtotalFor(lines, 'card')).toBe(22000);
  });

  it('as linhas da venda gravada levam o preço cobrado', () => {
    const [line] = priceLinesFor(lines, 'card');

    expect(line.product.priceInCents).toBe(11000);
    expect(line.quantity).toBe(2);
    // A sacola não muda: o preço da forma só vale na venda fechada.
    expect(lines[0].product.priceInCents).toBe(10000);
  });

  it('Pix e cartão fecham sem recebido nem troco', () => {
    expect(
      calculatePayment({
        subtotalInCents: 11000,
        discountInCents: 1000,
        receivedInCents: null,
        paymentMethod: 'card',
      }),
    ).toEqual({
      totalInCents: 10000,
      changeInCents: 0,
      missingInCents: 0,
      discountError: null,
      canConfirm: true,
    });
  });

  it('no Pix, desconto maior que o subtotal continua bloqueando', () => {
    const result = calculatePayment({
      subtotalInCents: 10000,
      discountInCents: 20000,
      receivedInCents: null,
      paymentMethod: 'pix',
    });

    expect(result.canConfirm).toBe(false);
    expect(result.discountError).not.toBeNull();
  });
});
