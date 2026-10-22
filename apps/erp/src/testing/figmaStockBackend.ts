// Módulo de estoque falso, com os dados das telas do Figma (só para os
// testes). Responde às rotas do contrato esperado (README, "Dados
// provisórios") como o backend vai responder, para os testes das telas
// verem a Pilha AA crítica, a Caixinha em promoção e as NFs do Figma sem o
// ERP associar dado de exemplo pelo nome do produto (#280). O adaptador
// provisório tem os próprios testes (infrastructure/api/stockApi.test.ts).
import type { Product } from '../domain/product/product.types.js';
import type { ProductExtras } from '../domain/product/productExtras.types.js';
import type {
  StockItem,
  StockLocation,
  StockMovement,
  StockMovementInput,
  Supplier,
} from '../domain/stock/stock.types.js';
import {
  getMovementDelta,
  getStockSituation,
  isValidMinStock,
  validateStockMovement,
} from '../domain/stock/stockRules.js';

/** Data fixa ("2024-05-28T10:15:00") ou relativa a hoje ("Ontem, 16:20"). */
type FigmaDate = string | { daysAgo: number; time: string };

type FigmaStock = Omit<StockItem, 'productId' | 'lastEntry'> & {
  lastEntry: { date: FigmaDate; supplierName: string; invoiceNumber: string };
};

/** Marca, detalhe, promoção e Mais Vendido do Figma, como o produto vai mandar. */
export const FIGMA_EXTRAS: Record<string, ProductExtras> = {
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
  mousepad: {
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

// O estoque das linhas do Figma, pelo id do produto nos testes. "-16 un p/
// ideal" no Figma é a distância até o mínimo (4 - 20).
const FIGMA_STOCK: Record<string, FigmaStock> = {
  pilha: {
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
  trico: {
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
  cafe: {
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
  caixinha: {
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
  mousepad: {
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
  relogio: {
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
};

/** Os outros produtos: 30 un. no Depósito, mínimo 10 e ideal 40. */
const OTHER_STOCK: Omit<StockItem, 'productId'> = {
  currentStock: 30,
  minStock: 10,
  idealStock: 40,
  unit: 'un',
  locationId: 'deposito',
  location: 'Depósito',
  sublocation: null,
  lastEntry: null,
};

export const FIGMA_SUPPLIERS: Supplier[] = [
  { id: 'distrib-eletrica', name: 'Distrib. Elétrica' },
  { id: 'confeccoes-sul', name: 'Confecções Sul' },
  { id: 'torrefacao', name: 'Torrefação' },
  { id: 'techglobal', name: 'TechGlobal' },
  { id: 'officeexpress', name: 'OfficeExpress' },
  { id: 'atelier', name: 'Atelier' },
];

export const FIGMA_LOCATIONS: StockLocation[] = [
  { id: 'corredores', name: 'Corredores' },
  { id: 'araras', name: 'Araras' },
  { id: 'prateleiras', name: 'Prateleiras' },
  { id: 'vitrines', name: 'Vitrines' },
  { id: 'deposito', name: 'Depósito' },
];

/** O produto com os campos extras do Figma, se ele for um dos seis. */
export function withFigmaExtras<T extends Product>(product: T): T {
  const extras = FIGMA_EXTRAS[product.id];
  return extras ? { ...product, ...extras } : product;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function resolveDate(date: FigmaDate, now: Date): string {
  if (typeof date === 'string') return date;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - date.daysAgo);
  return `${toDateKey(day)}T${date.time}:00`;
}

function notFound(method: string, path: string): Response {
  return Response.json(
    { statusCode: 404, message: `Cannot ${method} ${path}` },
    { status: 404 },
  );
}

function badRequest(message: string): Response {
  return Response.json({ statusCode: 400, message }, { status: 400 });
}

/**
 * Cria o módulo de estoque falso sobre a lista de produtos do backend falso
 * (`getProducts`, que pode mudar com cadastro e exclusão). `handle` devolve
 * a resposta das rotas de estoque, ou null para as outras rotas.
 */
export function createFigmaStockBackend(getProducts: () => Product[]) {
  const items = new Map<string, StockItem>();
  const movements: StockMovement[] = [];
  // O "+84 unidades, NF-e #4412 e #4409" do card Entradas do dia.
  const figmaTodayEntries = { units: 84, invoiceNumbers: ['4412', '4409'] };

  function getItem(product: Product): StockItem {
    const stored = items.get(product.id);
    if (stored) return stored;
    const figma = FIGMA_STOCK[product.id];
    const item: StockItem = figma
      ? {
          productId: product.id,
          ...figma,
          lastEntry: {
            ...figma.lastEntry,
            date: resolveDate(figma.lastEntry.date, new Date()),
          },
        }
      : { productId: product.id, ...OTHER_STOCK };
    items.set(product.id, item);
    return item;
  }

  function findProduct(productId: string): Product | undefined {
    return getProducts().find((product) => product.id === productId);
  }

  function listItems(): StockItem[] {
    return getProducts().map(getItem);
  }

  function registerMovement(input: StockMovementInput): Response {
    const product = findProduct(input.productId);
    if (!product) {
      return Response.json(
        { statusCode: 404, message: 'Produto não encontrado.' },
        { status: 404 },
      );
    }
    const item = getItem(product);
    if (validateStockMovement(item.currentStock, input.type, input.quantity)) {
      return badRequest('quantity inválida.');
    }
    const delta = getMovementDelta(
      item.currentStock,
      input.type,
      input.quantity,
    );
    const movement: StockMovement = {
      ...input,
      id: `mov-${movements.length + 1}`,
      createdAt: new Date().toISOString(),
      previousStock: item.currentStock,
      resultingStock: item.currentStock + delta,
    };
    return Response.json(record(product, movement), { status: 201 });
  }

  // Guarda a movimentação e atualiza o estoque do produto.
  function record(product: Product, movement: StockMovement): StockItem {
    const item = getItem(product);
    movements.push(movement);
    let lastEntry = item.lastEntry;
    if (movement.type === 'purchase') {
      // No dia do registro vale a hora dele; em outro dia, meio-dia.
      const createdOn = toDateKey(new Date(movement.createdAt));
      lastEntry = {
        date:
          movement.date === createdOn
            ? movement.createdAt
            : `${movement.date}T12:00:00`,
        supplierName:
          FIGMA_SUPPLIERS.find(
            (supplier) => supplier.id === movement.supplierId,
          )?.name ?? 'Fornecedor não informado',
        invoiceNumber: movement.invoiceNumber ?? null,
      };
    }
    const updated = {
      ...item,
      currentStock: movement.resultingStock,
      lastEntry,
    };
    items.set(product.id, updated);
    return updated;
  }

  /** Movimentações e mínimos que já estavam no backend antes do teste. */
  function seed({
    movements: seeded = [],
    minimums = {},
  }: {
    movements?: StockMovement[];
    minimums?: Record<string, number>;
  }) {
    for (const [productId, minStock] of Object.entries(minimums)) {
      const product = findProduct(productId);
      if (product) items.set(productId, { ...getItem(product), minStock });
    }
    for (const movement of seeded) {
      const product = findProduct(movement.productId);
      if (product) record(product, movement);
    }
  }

  function updateMinimum(productId: string, minStock: number): Response {
    const product = findProduct(productId);
    if (!product) {
      return Response.json(
        { statusCode: 404, message: 'Produto não encontrado.' },
        { status: 404 },
      );
    }
    if (!isValidMinStock(minStock)) return badRequest('minStock inválido.');
    const updated = { ...getItem(product), minStock };
    items.set(productId, updated);
    return Response.json(updated);
  }

  function summary(): Response {
    const now = new Date();
    const today = toDateKey(now);
    const todayEntries = movements.filter(
      (movement) =>
        (movement.type === 'purchase' || movement.type === 'return') &&
        movement.date === today,
    );
    const counts = movements
      .filter((movement) => movement.type === 'inventory')
      .map((movement) => movement.createdAt);
    return Response.json({
      critical: listItems().filter(
        (item) => getStockSituation(item) === 'critical',
      ).length,
      todayEntries: {
        units:
          figmaTodayEntries.units +
          todayEntries.reduce((sum, movement) => sum + movement.quantity, 0),
        invoiceNumbers: [
          ...new Set([
            ...figmaTodayEntries.invoiceNumbers,
            ...todayEntries.flatMap((movement) =>
              movement.invoiceNumber ? [movement.invoiceNumber] : [],
            ),
          ]),
        ],
      },
      inventoryAccuracy: 98.4,
      lastCountAt:
        counts.at(-1) ?? resolveDate({ daysAgo: 0, time: '08:30' }, now),
      lastInventoryAt: resolveDate({ daysAgo: 3, time: '18:00' }, now),
    });
  }

  function handle(
    method: string,
    path: string,
    body?: BodyInit | null,
  ): Response | null {
    if (path === '/api/v1/suppliers') return Response.json(FIGMA_SUPPLIERS);
    if (!path.startsWith('/api/v1/stock')) return null;
    const json = typeof body === 'string' ? JSON.parse(body) : null;

    if (path === '/api/v1/stock' && method === 'GET') {
      return Response.json(listItems());
    }
    if (path === '/api/v1/stock/movements') {
      if (method === 'GET') return Response.json(movements);
      if (method === 'POST') return registerMovement(json);
    }
    if (path === '/api/v1/stock/summary' && method === 'GET') return summary();
    if (path === '/api/v1/stock/locations' && method === 'GET') {
      return Response.json(FIGMA_LOCATIONS);
    }
    const productId = /^\/api\/v1\/stock\/([^/]+)$/.exec(path)?.[1];
    if (productId && method === 'PATCH') {
      return updateMinimum(decodeURIComponent(productId), json?.minStock);
    }
    return notFound(method, path);
  }

  return { handle, seed };
}

export type FigmaStockBackend = ReturnType<typeof createFigmaStockBackend>;
