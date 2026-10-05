// PROVISÓRIO: os 6 produtos das telas Produtos & Preços e Gestão & Estoque
// do Figma, com os campos que o backend ainda não tem. Só valem para os
// produtos cadastrados no ERP com o mesmo nome (sem diferença de acento,
// maiúscula ou espaço). Só os adaptadores (productExtrasApi.ts e
// stockApi.ts) leem este arquivo; as telas recebem os dados pelos hooks.
//
// Como apagar: quando o backend mandar um campo, o adaptador passa a usar o
// campo e o exemplo dele sai daqui. Quando todos chegarem, apague a pasta
// provisional/ e os trechos marcados "PROVISÓRIO" nos adaptadores.
//
// Divergências do Figma resolvidas aqui:
// - o mesmo produto aparece com EANs diferentes nas duas telas; ficam os da
//   tela de Estoque, que também aparecem no painel Nova Entrada;
// - os nomes que mudam entre as telas viram apelidos (`names`);
// - o preço de venda é sempre o real: o exemplo guarda só o preço "de".
import { toComparableText } from '../../../domain/text/comparableText.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type {
  StockItem,
  StockLocation,
  StockSummary,
  Supplier,
} from '../../../domain/stock/stock.types.js';
import type { ExampleDate } from './exampleDates.js';

export interface FigmaExample {
  /** Os nomes com que o produto aparece nas telas. */
  names: string[];
  extras: ProductExtras;
  stock: Omit<StockItem, 'productId' | 'lastEntry'> & {
    lastEntry: {
      date: ExampleDate;
      supplierName: string;
      invoiceNumber: string;
    };
  };
  /** Preços anteriores, do mais antigo ao mais novo; o atual é o real. */
  priceHistory: Array<{
    date: ExampleDate;
    sellingPrice: number;
    costPrice: number;
  }>;
}

const FIGMA_EXAMPLES: FigmaExample[] = [
  {
    names: ['Pilha AA Alcalina 4un'],
    extras: {
      brand: 'PowerMax',
      variant: 'Longa Duração',
      sku: 'EL-012',
      barcode: '7891033481023',
      originalPrice: null,
      isBestSeller: false,
    },
    // "-16 un p/ ideal" no Figma é a distância até o mínimo (4 - 20).
    stock: {
      currentStock: 4,
      minStock: 20,
      idealStock: 60,
      unit: 'un',
      locationId: 'corredores',
      location: 'Corredor A-02',
      sublocation: 'Gaveta 01 (Balcão)',
      lastEntry: {
        date: '2024-05-28T10:15:00',
        supplierName: 'Distrib. Elétrica',
        invoiceNumber: '4110',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 120, time: '09:00' },
        sellingPrice: 1390,
        costPrice: 750,
      },
      {
        date: { daysAgo: 60, time: '09:00' },
        sellingPrice: 1490,
        costPrice: 790,
      },
    ],
  },
  {
    names: ['Tricô Acolhedor', 'Tricô Acolhedor Tam M/G'],
    extras: {
      brand: 'Malhas Sul',
      variant: 'Tam M/G',
      sku: 'TR-108',
      barcode: '7894321908221',
      originalPrice: null,
      isBestSeller: false,
    },
    stock: {
      currentStock: 18,
      minStock: 10,
      idealStock: 30,
      unit: 'un',
      locationId: 'araras',
      location: 'Arara B-04',
      sublocation: 'Depósito Superior',
      lastEntry: {
        date: { daysAgo: 1, time: '16:20' },
        supplierName: 'Confecções Sul',
        invoiceNumber: '4409',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 120, time: '09:00' },
        sellingPrice: 11990,
        costPrice: 6200,
      },
      {
        date: { daysAgo: 60, time: '09:00' },
        sellingPrice: 12490,
        costPrice: 6500,
      },
    ],
  },
  {
    names: ['Café Especial Moído 500g'],
    extras: {
      brand: 'Fazenda Caparaó',
      variant: '100% Arábica',
      sku: 'AL-402',
      barcode: '7898877112040',
      originalPrice: null,
      isBestSeller: true,
    },
    stock: {
      currentStock: 45,
      minStock: 25,
      idealStock: 50,
      unit: 'un',
      locationId: 'prateleiras',
      location: 'Prateleira C-01',
      sublocation: 'Gôndola Central',
      lastEntry: {
        date: { daysAgo: 0, time: '07:45' },
        supplierName: 'Torrefação',
        invoiceNumber: '4412',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        sellingPrice: 2990,
        costPrice: 1690,
      },
      {
        date: { daysAgo: 45, time: '09:00' },
        sellingPrice: 3150,
        costPrice: 1780,
      },
    ],
  },
  {
    names: ['Caixinha de Som BT', 'Caixinha de Som BT Portátil'],
    extras: {
      brand: 'PulseTech',
      variant: '10W RMS IPX5',
      sku: 'EL-890',
      barcode: '7893322119011',
      // Promoção: de R$ 119,90 pelo preço de venda real (R$ 99,90 no Figma).
      originalPrice: 11990,
      isBestSeller: false,
    },
    stock: {
      currentStock: 12,
      minStock: 10,
      idealStock: 25,
      unit: 'un',
      locationId: 'vitrines',
      location: 'Vitrine Tech 02',
      sublocation: 'Trancado / Seguro',
      lastEntry: {
        date: '2024-05-24T14:30:00',
        supplierName: 'TechGlobal',
        invoiceNumber: '3991',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        sellingPrice: 12990,
        costPrice: 5500,
      },
      {
        date: { daysAgo: 30, time: '09:00' },
        sellingPrice: 11990,
        costPrice: 5500,
      },
    ],
  },
  {
    names: ['Mouse Pad Ergonômico'],
    extras: {
      brand: 'DeskCare',
      variant: 'Gel Anatômico',
      sku: 'AC-304',
      barcode: '7896655443210',
      originalPrice: null,
      isBestSeller: false,
    },
    stock: {
      currentStock: 29,
      minStock: 15,
      idealStock: 40,
      unit: 'un',
      locationId: 'corredores',
      location: 'Corredor A-01',
      sublocation: 'Nicho Superior',
      lastEntry: {
        date: '2024-05-20T11:00:00',
        supplierName: 'OfficeExpress',
        invoiceNumber: '3712',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        sellingPrice: 2290,
        costPrice: 1020,
      },
    ],
  },
  {
    names: ['Relógio Simples Minimalista', 'Relógio Minimalista Couro'],
    extras: {
      brand: 'Nordic Studio',
      variant: 'Aço Inox',
      sku: 'AC-110',
      barcode: '7899988776655',
      originalPrice: null,
      isBestSeller: false,
    },
    stock: {
      currentStock: 15,
      minStock: 10,
      idealStock: 20,
      unit: 'un',
      locationId: 'vitrines',
      location: 'Vitrine Frontal 01',
      sublocation: 'Expositor Vidro',
      lastEntry: {
        date: '2024-05-18T09:40:00',
        supplierName: 'Atelier',
        invoiceNumber: '3501',
      },
    },
    priceHistory: [
      {
        date: { daysAgo: 180, time: '09:00' },
        sellingPrice: 7990,
        costPrice: 3800,
      },
      {
        date: { daysAgo: 90, time: '09:00' },
        sellingPrice: 8490,
        costPrice: 4000,
      },
    ],
  },
];

// "  Relógio   minimalista COURO " e "Relógio Minimalista Couro" são o
// mesmo produto.
function toExampleKey(name: string): string {
  return toComparableText(name.trim().replace(/\s+/g, ' '));
}

// Map, e não objeto, para um produto chamado "constructor" não achar o que o
// objeto herda.
const EXAMPLES_BY_NAME = new Map(
  FIGMA_EXAMPLES.flatMap((example) =>
    example.names.map((name) => [toExampleKey(name), example] as const),
  ),
);

export function findFigmaExample(
  productName: string,
): FigmaExample | undefined {
  return EXAMPLES_BY_NAME.get(toExampleKey(productName));
}

/** Fornecedores das NFs do Figma (GET /api/v1/suppliers). */
export const EXAMPLE_SUPPLIERS: Supplier[] = [
  { id: 'distrib-eletrica', name: 'Distrib. Elétrica' },
  { id: 'confeccoes-sul', name: 'Confecções Sul' },
  { id: 'torrefacao', name: 'Torrefação' },
  { id: 'techglobal', name: 'TechGlobal' },
  { id: 'officeexpress', name: 'OfficeExpress' },
  { id: 'atelier', name: 'Atelier' },
];

/** Áreas do filtro "Local" (GET /api/v1/stock/locations). */
export const EXAMPLE_LOCATIONS: StockLocation[] = [
  { id: 'corredores', name: 'Corredores' },
  { id: 'araras', name: 'Araras' },
  { id: 'prateleiras', name: 'Prateleiras' },
  { id: 'vitrines', name: 'Vitrines' },
  { id: 'deposito', name: 'Depósito' },
];

/**
 * Indicadores fixos da tela de estoque. As entradas de hoje registradas no
 * navegador somam às do Figma ("+84 unidades", NF-e #4412 e #4409).
 */
export const EXAMPLE_SUMMARY: {
  todayEntries: StockSummary['todayEntries'];
  inventoryAccuracy: number;
  lastCountAt: ExampleDate;
  lastInventoryAt: ExampleDate;
} = {
  todayEntries: { units: 84, invoiceNumbers: ['4412', '4409'] },
  inventoryAccuracy: 98.4,
  lastCountAt: { daysAgo: 0, time: '08:30' },
  lastInventoryAt: { daysAgo: 3, time: '18:00' },
};
