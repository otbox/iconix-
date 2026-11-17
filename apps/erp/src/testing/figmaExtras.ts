// Marca, detalhe, promoção e Mais Vendido dos produtos do Figma, como o
// backend vai mandar no produto (só para os testes). O ERP não associa dado
// de exemplo pelo nome do produto (#280): quem quer ver a Caixinha em
// promoção ou o Café como Mais Vendido manda esses campos no produto.
import type { Product } from '../domain/product/product.types.js';
import type { ProductExtras } from '../domain/product/productExtras.types.js';

/** Marca, detalhe, promoção e Mais Vendido do Figma, como o produto manda. */
export const FIGMA_EXTRAS: Record<
  string,
  ProductExtras & Pick<Product, 'brand' | 'variant'>
> = {
  pilha: {
    brand: 'PowerMax',
    variant: 'Longa Duração',
    originalPrice: null,
    isBestSeller: false,
  },
  trico: {
    brand: 'Malhas Sul',
    variant: 'Tam M/G',
    originalPrice: null,
    isBestSeller: false,
  },
  cafe: {
    brand: 'Fazenda Caparaó',
    variant: '100% Arábica',
    originalPrice: null,
    isBestSeller: true,
  },
  // Promoção: de R$ 119,90 pelo preço à vista do produto.
  caixinha: {
    brand: 'PulseTech',
    variant: '10W RMS IPX5',
    originalPrice: 11990,
    isBestSeller: false,
  },
  'mouse-pad': {
    brand: 'DeskCare',
    variant: 'Gel Anatômico',
    originalPrice: null,
    isBestSeller: false,
  },
  relogio: {
    brand: 'Nordic Studio',
    variant: 'Aço Inox',
    originalPrice: null,
    isBestSeller: false,
  },
};

/** O produto com os campos extras do Figma, se ele for um dos seis. */
export function withFigmaExtras<T extends Product>(product: T): T {
  const extras = FIGMA_EXTRAS[product.id];
  return extras ? { ...product, ...extras } : product;
}
