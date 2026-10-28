// Backend falso das rotas de estoque, com estado em memória, como o servidor:
// usado pelos testes da tela de Estoque e pelos de Produtos & Preços (a tela
// de Produtos também lê o estoque). Só os testes importam este arquivo.
import type { Product } from '../../../domain/product/product.types.js';
import type {
  StockEntry,
  StockItem,
  StockMovement,
  StockMovementInput,
} from '../../../domain/stock/stock.types.js';

/** Segunda-feira, 05/10/2026, 15:00 no fuso do navegador. */
export const TEST_NOW = new Date(2026, 9, 5, 15, 0);

/** Resposta do NestJS para uma rota que não existe. */
export function notFound(method: string, path: string): Response {
  return Response.json(
    { statusCode: 404, message: `Cannot ${method} ${path}` },
    { status: 404 },
  );
}

// Estoque de partida de cada produto, como o backend teria no banco. Os 6 do
// Figma têm os números da tela; os demais, o padrão (30 un. no Depósito).
const DEPOSITO: SeedStock = {
  currentStock: 30,
  minStock: 10,
  idealStock: 40,
  location: 'Depósito',
  sublocation: null,
  lastEntry: null,
};

interface SeedStock {
  currentStock: number;
  minStock: number;
  idealStock: number;
  location: string | null;
  sublocation: string | null;
  lastEntry: StockEntry | null;
}

const STOCK_SEED: Record<string, SeedStock> = {
  pilha: {
    currentStock: 4,
    minStock: 20,
    idealStock: 60,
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
    location: 'Arara B-04',
    sublocation: 'Depósito Superior',
    lastEntry: {
      date: new Date(2026, 9, 4, 16, 20).toISOString(),
      supplierName: 'Confecções Sul',
      invoiceNumber: '4409',
    },
  },
  cafe: {
    currentStock: 45,
    minStock: 25,
    idealStock: 50,
    location: 'Prateleira C-01',
    sublocation: 'Gôndola Central',
    lastEntry: {
      date: new Date(2026, 9, 5, 7, 45).toISOString(),
      supplierName: 'Torrefação',
      invoiceNumber: '4412',
    },
  },
  caixinha: {
    currentStock: 12,
    minStock: 10,
    idealStock: 25,
    location: 'Vitrine Tech 02',
    sublocation: 'Trancado / Seguro',
    lastEntry: {
      date: '2024-05-24T14:30:00',
      supplierName: 'TechGlobal',
      invoiceNumber: '3991',
    },
  },
  'mouse-pad': {
    currentStock: 29,
    minStock: 15,
    idealStock: 40,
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
    location: 'Vitrine Frontal 01',
    sublocation: 'Expositor Vidro',
    lastEntry: {
      date: '2024-05-18T09:40:00',
      supplierName: 'Atelier',
      invoiceNumber: '3501',
    },
  },
};

function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Estoque em memória: o que o backend guarda e recalcula a cada chamada. */
function createStockState(
  products: Pick<Product, 'id'>[],
  initialMovements: StockMovement[],
  minimums: Record<string, number>,
) {
  const stock = new Map<string, SeedStock>(
    products.map((product) => [
      product.id,
      { ...(STOCK_SEED[product.id] ?? DEPOSITO) },
    ]),
  );
  for (const [productId, minStock] of Object.entries(minimums)) {
    const seed = stock.get(productId);
    if (seed) seed.minStock = minStock;
  }
  // As movimentações iniciais já aconteceram: o estoque fica no que elas deixaram.
  for (const movement of initialMovements) {
    const seed = stock.get(movement.productId);
    if (seed) seed.currentStock = movement.resultingStock;
  }
  const movements = [...initialMovements];

  function toItem(productId: string): StockItem {
    const seed = stock.get(productId) as SeedStock;
    return {
      productId,
      currentStock: seed.currentStock,
      minStock: seed.minStock,
      idealStock: seed.idealStock,
      unit: 'un',
      locationId: seed.location,
      location: seed.location,
      sublocation: seed.sublocation,
      lastEntry: seed.lastEntry,
    };
  }

  return {
    movements,
    items: () => [...stock.keys()].map(toItem),
    locations: () => {
      const names = new Set(
        [...stock.values()].flatMap((seed) =>
          seed.location ? [seed.location] : [],
        ),
      );
      return [...names].map((name) => ({ id: name, name }));
    },
    summary: () => {
      const today = toDateKey(new Date());
      const entries = movements.filter(
        (movement) =>
          (movement.type === 'purchase' || movement.type === 'return') &&
          movement.date === today,
      );
      const lastCount = movements
        .filter((movement) => movement.type === 'inventory')
        .at(-1);
      return {
        critical: [...stock.values()].filter(
          (seed) => seed.currentStock <= 0 || seed.currentStock < seed.minStock,
        ).length,
        todayEntries: {
          units: entries.reduce((sum, movement) => sum + movement.quantity, 0),
          invoiceNumbers: entries.flatMap((movement) =>
            movement.invoiceNumber ? [movement.invoiceNumber] : [],
          ),
        },
        inventoryAccuracy: null,
        lastCountAt: lastCount?.createdAt ?? null,
        lastInventoryAt: lastCount?.createdAt ?? null,
      };
    },
    register(input: StockMovementInput) {
      const seed = stock.get(input.productId);
      if (!seed) {
        return {
          ok: false as const,
          status: 404,
          message: 'Produto não encontrado.',
        };
      }
      const previousStock = seed.currentStock;
      if (
        !Number.isInteger(input.quantity) ||
        input.quantity < (input.type === 'inventory' ? 0 : 1)
      ) {
        return {
          ok: false as const,
          status: 400,
          message: 'quantity inválida.',
        };
      }
      if (input.type === 'adjustment' && input.quantity > previousStock) {
        return {
          ok: false as const,
          status: 400,
          message: 'O ajuste excede o estoque.',
        };
      }
      const resultingStock =
        input.type === 'inventory'
          ? input.quantity
          : previousStock +
            (input.type === 'adjustment' ? -input.quantity : input.quantity);
      seed.currentStock = resultingStock;
      const createdAt = new Date().toISOString();
      movements.push({
        ...input,
        id: `mov-${movements.length + 1}`,
        createdAt,
        previousStock,
        resultingStock,
      });
      if (input.type === 'purchase') {
        seed.lastEntry = {
          date: createdAt,
          supplierName: input.supplierName ?? null,
          invoiceNumber: input.invoiceNumber ?? null,
        };
      }
      return { ok: true as const, item: toItem(input.productId) };
    },
    setMinStock(productId: string, minStock: number) {
      const seed = stock.get(productId);
      if (!seed) return null;
      seed.minStock = minStock;
      return toItem(productId);
    },
  };
}

/** Backend falso das rotas de /api/v1/stock; null para o que não é de estoque. */
export function createStockBackend(
  products: Pick<Product, 'id'>[],
  initialMovements: StockMovement[] = [],
  minimums: Record<string, number> = {},
) {
  const state = createStockState(products, initialMovements, minimums);
  return {
    answer(
      method: string,
      path: string,
      body?: BodyInit | null,
    ): Response | null {
      if (method === 'GET' && path === '/api/v1/stock') {
        return Response.json(state.items());
      }
      if (method === 'GET' && path === '/api/v1/stock/summary') {
        return Response.json(state.summary());
      }
      if (method === 'GET' && path === '/api/v1/stock/locations') {
        return Response.json(state.locations());
      }
      if (method === 'GET' && path === '/api/v1/stock/movements') {
        return Response.json(state.movements);
      }
      if (method === 'POST' && path === '/api/v1/stock/movements') {
        const result = state.register(
          JSON.parse(String(body)) as StockMovementInput,
        );
        return result.ok
          ? Response.json(result.item, { status: 201 })
          : Response.json(
              { statusCode: result.status, message: result.message },
              { status: result.status },
            );
      }
      const productId = /^\/api\/v1\/stock\/([^/]+)$/.exec(path)?.[1];
      if (method === 'PATCH' && productId) {
        const item = state.setMinStock(
          decodeURIComponent(productId),
          JSON.parse(String(body)).minStock as number,
        );
        return item
          ? Response.json(item)
          : Response.json(
              { statusCode: 404, message: 'Produto não encontrado.' },
              { status: 404 },
            );
      }
      return null;
    },
  };
}
