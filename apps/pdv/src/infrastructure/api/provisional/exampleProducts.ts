import type { PdvProduct } from '../../../domain/sale/product.types.js';

// PROVISÓRIO: o caixa vende estes produtos quando o backend principal não
// responde, até a pdv-local-api ter GET /products (cópia local do catálogo
// para vender sem internet). Eles também dão o SKU, o EAN e o detalhe dos
// produtos do backend com o mesmo nome (productCodes.ts). Os 6 produtos são
// os do Figma, com os mesmos SKU, EAN e preços do ERP, e o estoque "não
// conferido" (o caixa não sabe o estoque deles). Os EANs são os da tela
// Gestão & Estoque, que o ERP também adotou (as telas do Figma mostram EANs
// diferentes).
// Para apagar: remover esta pasta quando o backend mandar SKU e EAN e a
// pdv-local-api tiver os produtos.
export const EXAMPLE_PRODUCTS: PdvProduct[] = [
  {
    id: 'example-tr-108',
    name: 'Tricô Acolhedor',
    sku: 'TR-108',
    barcode: '7894321908221',
    detail: 'Tam: M • Cor: Areia',
    priceInCents: 12990,
    stockQuantity: null,
  },
  {
    id: 'example-al-402',
    name: 'Café Especial Moído 500g',
    sku: 'AL-402',
    barcode: '7898877112040',
    detail: 'Torra Média Gourmet',
    priceInCents: 3250,
    stockQuantity: null,
  },
  {
    id: 'example-el-890',
    name: 'Caixinha de Som BT Portátil',
    sku: 'EL-890',
    barcode: '7893322119011',
    detail: 'Preto Fosco',
    priceInCents: 9990,
    stockQuantity: null,
  },
  {
    id: 'example-el-012',
    name: 'Pilha AA Alcalina 4un',
    sku: 'EL-012',
    barcode: '7891033481023',
    detail: 'Duracell / Loja ES',
    priceInCents: 1590,
    stockQuantity: null,
  },
  {
    id: 'example-ac-304',
    name: 'Mouse Pad Ergonômico',
    sku: 'AC-304',
    barcode: '7896655443210',
    detail: 'Cinza Chumbo',
    priceInCents: 2490,
    stockQuantity: null,
  },
  {
    id: 'example-ac-110',
    name: 'Relógio Simples Minimalista',
    sku: 'AC-110',
    barcode: '7899988776655',
    detail: 'Pulseira de Couro',
    priceInCents: 8990,
    stockQuantity: null,
  },
];
