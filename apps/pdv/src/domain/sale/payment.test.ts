import { describe, expect, it } from 'vitest';
import { calculatePayment } from './payment.js';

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
