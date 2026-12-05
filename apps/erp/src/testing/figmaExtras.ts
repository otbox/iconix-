// Marca, detalhe, promoção e Mais Vendido dos produtos do Figma, como o
// backend manda no produto (só para os testes). O ERP não associa dado
// de exemplo pelo nome do produto (#280): quem quer ver a Caixinha em
// promoção ou o Café como Mais Vendido manda esses campos no produto.
import type { Product } from '../domain/product/product.types.js';
import type { ProductExtras } from '../domain/product/productExtras.types.js';

type FigmaExtras = ProductExtras &
  Pick<Product, 'brand' | 'variant'> &
  Partial<
    Pick<
      Product,
      'originalPrice' | 'originalPixPrice' | 'promotionEndsAt' | 'promotion'
    >
  >;

/** Marca, detalhe, promoção e Mais Vendido do Figma, como o produto manda. */
export const FIGMA_EXTRAS: Record<string, FigmaExtras> = {
  pilha: {
    brand: 'PowerMax',
    variant: 'Longa Duração',
    isBestSeller: false,
  },
  trico: {
    brand: 'Malhas Sul',
    variant: 'Tam M/G',
    isBestSeller: false,
  },
  cafe: {
    brand: 'Fazenda Caparaó',
    variant: '100% Arábica',
    isBestSeller: true,
  },
  // Promoção vigente: de R$ 119,90 pelo preço à vista do produto. No
  // cartão, os mesmos R$ 5,00 acima (ver productsTestBackend.ts).
  caixinha: {
    brand: 'PulseTech',
    variant: '10W RMS IPX5',
    originalPrice: 12490,
    originalPixPrice: 11990,
    promotionEndsAt: '2026-11-11T02:59:59.999Z',
    promotion: {
      type: 'fixed',
      value: 2000,
      startsOn: '2026-11-01',
      endsOn: '2026-11-10',
      status: 'active',
    },
    isBestSeller: false,
  },
  'mouse-pad': {
    brand: 'DeskCare',
    variant: 'Gel Anatômico',
    isBestSeller: false,
  },
  relogio: {
    brand: 'Nordic Studio',
    variant: 'Aço Inox',
    isBestSeller: false,
  },
};

/** O produto com os campos extras do Figma, se ele for um dos seis. */
export function withFigmaExtras<T extends Product>(product: T): T {
  const extras = FIGMA_EXTRAS[product.id];
  return extras ? { ...product, ...extras } : product;
}
