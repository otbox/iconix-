import { describe, expect, it } from 'vitest';
import { EXAMPLE_PRODUCTS } from '../../infrastructure/api/provisional/exampleProducts.js';
import {
  buildReceiptText,
  buildWhatsAppShareUrl,
  formatDiscount,
  formatSaleDateTime,
} from './receipt.js';
import type { RegisteredSale } from './sale.types.js';
import { formatSaleNumber } from './sale.types.js';

const withPlainSpaces = (text: string) => text.replace(/ /g, ' ');

const pilha = EXAMPLE_PRODUCTS.find((product) => product.code === 'EL-012')!;

const sale: RegisteredSale = {
  id: 'uuid-1',
  number: 'OFF-0001',
  createdAt: new Date(2026, 9, 5, 14, 32).toISOString(),
  synced: false,
  savedOnlyInBrowser: false,
  stockWarnings: [],
  lines: [{ product: pilha, quantity: 2 }],
  subtotalInCents: 3180,
  discountInCents: 180,
  totalInCents: 3000,
  paymentMethod: 'cash',
  receivedInCents: 5000,
  changeInCents: 2000,
  operatorId: '5a1f0c3e-0000-4000-8000-000000000002',
  operatorName: 'Esposa do Sergio',
};

describe('formatSaleNumber', () => {
  it('usa quatro dígitos depois de OFF-', () => {
    expect(formatSaleNumber(7)).toBe('OFF-0007');
    expect(formatSaleNumber(1042)).toBe('OFF-1042');
  });
});

describe('formatSaleDateTime', () => {
  it('mostra "Hoje" no mesmo dia, como no Figma', () => {
    const now = new Date(2026, 9, 5, 18, 0);
    expect(formatSaleDateTime(sale.createdAt, now)).toBe('Hoje, 14:32');
  });

  it('mostra a data em outro dia', () => {
    const now = new Date(2026, 9, 6, 9, 0);
    expect(formatSaleDateTime(sale.createdAt, now)).toBe('05/10/2026, 14:32');
  });
});

describe('formatDiscount', () => {
  it('mostra o desconto com o sinal de menos', () => {
    expect(withPlainSpaces(formatDiscount(2150))).toBe('- R$ 21,50');
    expect(withPlainSpaces(formatDiscount(0))).toBe('R$ 0,00');
  });
});

describe('cupom para o WhatsApp', () => {
  it('traz a venda, os itens, o total e o troco', () => {
    const text = withPlainSpaces(buildReceiptText(sale, 'Loja ES'));

    expect(text).toContain('Loja ES — Cupom não fiscal');
    expect(text).toContain('Venda #OFF-0001 • 05/10/2026 14:32');
    expect(text).toContain('2x Pilha AA Alcalina 4un — R$ 31,80');
    expect(text).toContain('Desconto: - R$ 1,80');
    expect(text).toContain('Total pago: R$ 30,00');
    expect(text).toContain('Operador: Esposa do Sergio');
    expect(text).toContain('Dinheiro: recebido R$ 50,00 • troco R$ 20,00');
  });

  it('no Pix e no cartão, mostra a forma sem recebido nem troco', () => {
    const pix = buildReceiptText(
      {
        ...sale,
        paymentMethod: 'pix',
        receivedInCents: null,
        changeInCents: null,
      },
      'Loja ES',
    );
    const card = buildReceiptText(
      {
        ...sale,
        paymentMethod: 'card',
        receivedInCents: null,
        changeInCents: null,
      },
      'Loja ES',
    );

    expect(pix).toContain('Pagamento: Pix');
    expect(pix).not.toContain('troco');
    expect(card).toContain('Pagamento: Cartão');
  });

  it('codifica o texto no link do WhatsApp', () => {
    const url = buildWhatsAppShareUrl('Venda #OFF-0001 & cia\nTotal');

    expect(url).toBe(
      'https://wa.me/?text=Venda%20%23OFF-0001%20%26%20cia%0ATotal',
    );
  });
});
