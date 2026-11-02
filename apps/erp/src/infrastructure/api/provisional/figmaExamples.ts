// PROVISÓRIO: os 6 produtos da tela Produtos & Preços do Figma, com os campos
// que o backend ainda não tem (marca, detalhe, promoção, mais vendido, histórico
// de preço). Só valem para os
// produtos cadastrados no ERP com o mesmo nome (sem diferença de acento,
// maiúscula ou espaço). Só o adaptador productExtrasApi.ts lê este arquivo;
// as telas recebem os dados pelos hooks.
//
// Como apagar: quando o backend mandar um campo, o adaptador passa a usar o
// campo e o exemplo dele sai daqui. Quando todos chegarem, apague a pasta
// provisional/ e os trechos marcados "PROVISÓRIO" nos adaptadores.
//
// Divergências do Figma resolvidas aqui:
// - os nomes que mudam entre as telas viram apelidos (`names`);
// - o preço à vista é sempre o real: o exemplo guarda só o preço "de".
import { toComparableText } from '../../../domain/text/comparableText.js';
import type { ProductExtras } from '../../../domain/product/productExtras.types.js';
import type {
  StockItem,
  StockSummary,
} from '../../../domain/stock/stock.types.js';
import type { ExampleDate } from './exampleDates.js';

export interface FigmaExample {
  /** Os nomes com que o produto aparece nas telas. */
  names: string[];
  extras: ProductExtras;
  /** Preços anteriores, do mais antigo ao mais novo; o atual é o real. */
  priceHistory: Array<{
    date: ExampleDate;
    cashPrice: number;
    costPrice: number;
  }>;
}

const FIGMA_EXAMPLES: FigmaExample[] = [
  {
    names: ['Pilha AA Alcalina 4un'],
    extras: {
      brand: 'PowerMax',
      variant: 'Longa Duração',
      originalPrice: null,
      isBestSeller: false,
    },
    priceHistory: [
      {
        date: { daysAgo: 120, time: '09:00' },
        cashPrice: 1390,
        costPrice: 750,
      },
      {
        date: { daysAgo: 60, time: '09:00' },
        cashPrice: 1490,
        costPrice: 790,
      },
    ],
  },
  {
    names: ['Tricô Acolhedor', 'Tricô Acolhedor Tam M/G'],
    extras: {
      brand: 'Malhas Sul',
      variant: 'Tam M/G',
      originalPrice: null,
      isBestSeller: false,
    },
    priceHistory: [
      {
        date: { daysAgo: 120, time: '09:00' },
        cashPrice: 11990,
        costPrice: 6200,
      },
      {
        date: { daysAgo: 60, time: '09:00' },
        cashPrice: 12490,
        costPrice: 6500,
      },
    ],
  },
  {
    names: ['Café Especial Moído 500g'],
    extras: {
      brand: 'Fazenda Caparaó',
      variant: '100% Arábica',
      originalPrice: null,
      isBestSeller: true,
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        cashPrice: 2990,
        costPrice: 1690,
      },
      {
        date: { daysAgo: 45, time: '09:00' },
        cashPrice: 3150,
        costPrice: 1780,
      },
    ],
  },
  {
    names: ['Caixinha de Som BT', 'Caixinha de Som BT Portátil'],
    extras: {
      brand: 'PulseTech',
      variant: '10W RMS IPX5',
      // Promoção: de R$ 119,90 pelo preço à vista real (R$ 99,90 no Figma).
      originalPrice: 11990,
      isBestSeller: false,
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        cashPrice: 12990,
        costPrice: 5500,
      },
      {
        date: { daysAgo: 30, time: '09:00' },
        cashPrice: 11990,
        costPrice: 5500,
      },
    ],
  },
  {
    names: ['Mouse Pad Ergonômico'],
    extras: {
      brand: 'DeskCare',
      variant: 'Gel Anatômico',
      originalPrice: null,
      isBestSeller: false,
    },
    priceHistory: [
      {
        date: { daysAgo: 90, time: '09:00' },
        cashPrice: 2290,
        costPrice: 1020,
      },
    ],
  },
  {
    names: ['Relógio Simples Minimalista', 'Relógio Minimalista Couro'],
    extras: {
      brand: 'Nordic Studio',
      variant: 'Aço Inox',
      originalPrice: null,
      isBestSeller: false,
    },
    priceHistory: [
      {
        date: { daysAgo: 180, time: '09:00' },
        cashPrice: 7990,
        costPrice: 3800,
      },
      {
        date: { daysAgo: 90, time: '09:00' },
        cashPrice: 8490,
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
