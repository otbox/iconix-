import { describe, expect, it } from 'vitest';
import { getDiscountPercent, getProductBadge } from './productBadge.js';
import { formatBarcode, formatCode } from './productCodes.js';

const NO_EXTRAS = { isBestSeller: false };

describe('selo da linha', () => {
  it('Inativo vem antes de tudo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: false,
        pixPrice: 9990,
        originalPixPrice: 11990,
        extras: { isBestSeller: true },
        stockSituation: 'critical',
      }),
    ).toEqual({ kind: 'inactive' });
  });

  it('estoque abaixo do mínimo vira Reposição, mesmo em promoção', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        pixPrice: 9990,
        originalPixPrice: 11990,
        extras: { isBestSeller: true },
        stockSituation: 'critical',
      }),
    ).toEqual({ kind: 'restock' });
  });

  it('em ATENÇÃO, a promoção continua aparecendo (a Caixinha do Figma)', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        pixPrice: 9990,
        originalPixPrice: 11990,
        extras: { isBestSeller: true },
        stockSituation: 'warning',
      }),
    ).toEqual({ kind: 'promotion', discountPercent: 17 });
  });

  it('Mais Vendido vem antes de Ativo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        pixPrice: 3250,
        originalPixPrice: null,
        extras: { isBestSeller: true },
        stockSituation: 'normal',
      }),
    ).toEqual({ kind: 'bestSeller' });
  });

  it('sem nada especial, ou sem estoque cadastrado, é Ativo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        pixPrice: 1000,
        originalPixPrice: null,
        extras: NO_EXTRAS,
        stockSituation: null,
      }),
    ).toEqual({ kind: 'active' });
  });
});

describe('desconto da promoção', () => {
  it('é calculado pelos preços: de R$ 119,90 por R$ 99,90 dá 17%', () => {
    expect(getDiscountPercent(11990, 9990)).toBe(17);
  });

  it('R$ 100 com 20%: -20%, também com desconto do Pix', () => {
    expect(getDiscountPercent(10000, 8000)).toBe(20);
    expect(getDiscountPercent(9500, 7600)).toBe(20);
  });

  it('não existe quando o preço "de" não é maior que o à vista', () => {
    expect(getDiscountPercent(9990, 9990)).toBeNull();
    expect(getDiscountPercent(null, 9990)).toBeNull();
  });
});

describe('códigos do produto', () => {
  it('mostra o código com "#" e o EAN que falta como "—"', () => {
    expect(formatCode('Y5ZQC')).toBe('#Y5ZQC');
    expect(formatBarcode('7891033481026')).toBe('7891033481026');
    expect(formatBarcode(null)).toBe('—');
  });
});
