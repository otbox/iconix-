import { describe, expect, it } from 'vitest';
import {
  buildProductInquiryMessage,
  formatProductReference,
} from './productInquiryMessage.js';

describe('buildProductInquiryMessage', () => {
  it('asks about the product by name and reference, as in the Figma', () => {
    expect(
      buildProductInquiryMessage({
        name: 'Relógio Simples',
        referenceCode: 'RL-065',
      }),
    ).toBe(
      'Olá, Loja ES! Gostaria de tirar dúvidas sobre o produto: Relógio Simples (Ref: #RL-065).',
    );
  });
});

describe('formatProductReference', () => {
  it('joins the name and the reference with the "#"', () => {
    expect(
      formatProductReference({
        name: 'Caixinha de Som BT',
        referenceCode: 'EL-099',
      }),
    ).toBe('Caixinha de Som BT (Ref: #EL-099)');
  });
});
