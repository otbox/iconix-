import { describe, expect, it } from 'vitest';
import { getDiscountPercent, getProductBadge } from './productBadge.js';
import { formatBarcode, formatSku } from './productCodes.js';

const NO_EXTRAS = { originalPrice: null, isBestSeller: false };

describe('selo da linha', () => {
  it('Inativo vem antes de tudo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: false,
        sellingPrice: 9990,
        extras: { originalPrice: 11990, isBestSeller: true },
        stockSituation: 'critical',
      }),
    ).toEqual({ kind: 'inactive' });
  });

  it('estoque abaixo do mínimo vira Reposição, mesmo em promoção', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        sellingPrice: 9990,
        extras: { originalPrice: 11990, isBestSeller: true },
        stockSituation: 'critical',
      }),
    ).toEqual({ kind: 'restock' });
  });

  it('em ATENÇÃO, a promoção continua aparecendo (a Caixinha do Figma)', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        sellingPrice: 9990,
        extras: { originalPrice: 11990, isBestSeller: true },
        stockSituation: 'warning',
      }),
    ).toEqual({ kind: 'promotion', discountPercent: 17 });
  });

  it('Mais Vendido vem antes de Ativo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        sellingPrice: 3250,
        extras: { originalPrice: null, isBestSeller: true },
        stockSituation: 'normal',
      }),
    ).toEqual({ kind: 'bestSeller' });
  });

  it('sem nada especial, ou sem estoque cadastrado, é Ativo', () => {
    expect(
      getProductBadge({
        isActiveInCatalog: true,
        sellingPrice: 1000,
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

  it('não existe quando o preço "de" não é maior que o de venda', () => {
    expect(getDiscountPercent(9990, 9990)).toBeNull();
    expect(getDiscountPercent(null, 9990)).toBeNull();
  });
});

describe('códigos do produto', () => {
  it('mostra o SKU com "#" e o EAN que falta como "—"', () => {
    expect(formatSku('EL-012')).toBe('#EL-012');
    expect(formatBarcode('7891033481023')).toBe('7891033481023');
    expect(formatBarcode(null)).toBe('—');
  });
});
