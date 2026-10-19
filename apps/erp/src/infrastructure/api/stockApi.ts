import type { Product } from '../../domain/product/product.types.js';
import type {
  StockItem,
  StockLocation,
  StockMovement,
  StockMovementInput,
  StockSummary,
  Supplier,
} from '../../domain/stock/stock.types.js';
import {
  getMovementDelta,
  getStockSituation,
  isValidMinStock,
  validateStockMovement,
} from '../../domain/stock/stockRules.js';
import {
  BackendRequestError,
  HTTP_STATUS,
  requestBackend,
} from './backendApi.js';
import { isMissingRoute, isUnknownRoute } from './missingRoute.js';
import { fetchProducts } from './productApi.js';
import { DEFAULT_STOCK } from './provisional/defaults.js';
import {
  resolveExampleDate,
  toLocalDateKey,
} from './provisional/exampleDates.js';
import {
  EXAMPLE_LOCATIONS,
  EXAMPLE_SUMMARY,
  EXAMPLE_SUPPLIERS,
  findFigmaExample,
} from './provisional/figmaExamples.js';
import {
  readStoredMinimums,
  saveStoredMinimum,
} from './provisional/stockMinimumsStorage.js';
import {
  createMovementId,
  readStoredMovements,
  saveStoredMovement,
} from './provisional/stockMovementsStorage.js';

// Estoque dos produtos: quantidades, mínimo e ideal, local, última entrada,
// movimentações, fornecedores, locais e os indicadores da tela de estoque.
//
// PROVISÓRIO até o backend ter o módulo de estoque. Cada rota abaixo é
// tentada primeiro; enquanto ela responde 404 (rota que não existe; no POST,
// só o "Cannot POST ..." do NestJS, porque lá o 404 também é o do produto
// inexistente), o adaptador usa os exemplos do Figma (provisional/) e
// guarda as movimentações e os mínimos alterados neste navegador. Contrato
// esperado:
// - GET /api/v1/stock → StockItem[] (domain/stock/stock.types.ts)
// - POST /api/v1/stock/movements recebe StockMovementInput em JSON e
//   devolve o StockItem atualizado; 400 para quantidade inválida ou saída
//   (ajuste, quebra, devolução ao fornecedor) maior que o estoque, 404 para
//   produto inexistente. O tipo "breakage" (quebra) e o campo "direction"
//   (sentido da devolução e do ajuste) entraram na #180 e são opcionais
//   para quem já gravava: sem direction, a devolução soma e o ajuste tira
// - GET /api/v1/stock/movements → StockMovement[], que pode trazer também
//   a venda do PDV (type "sale"), se o PO confirmar
// - PATCH /api/v1/stock/:productId recebe { minStock } em JSON e devolve o
//   StockItem atualizado; 400 para mínimo negativo, decimal ou vazio, 404
//   para produto inexistente (task [Back] #183)
// - GET /api/v1/stock/summary → StockSummary
// - GET /api/v1/suppliers → [{ id, name }]
// - GET /api/v1/stock/locations → [{ id, name }]
// As rotas de leitura e a de gravação devem chegar juntas: com GET real e
// POST provisório, a entrada ficaria só no navegador. Quando o módulo
// entrar, o 404 deixa de acontecer e os trechos marcados "PROVISÓRIO" e a
// pasta provisional/ podem ser apagados.
const STOCK_PATH = '/api/v1/stock';
const STOCK_MOVEMENTS_PATH = '/api/v1/stock/movements';
const STOCK_SUMMARY_PATH = '/api/v1/stock/summary';
const STOCK_LOCATIONS_PATH = '/api/v1/stock/locations';
const SUPPLIERS_PATH = '/api/v1/suppliers';

/** Tudo o que a tela de estoque carrega de uma vez. */
export interface StockOverview {
  items: StockItem[];
  suppliers: Supplier[];
  locations: StockLocation[];
  summary: StockSummary;
}

// Busca a rota real; só o 404 cai no provisório. Falta de conexão e os
// outros erros do backend continuam sendo erro, para a tela avisar.
async function getOrProvisional<T>(
  path: string,
  provisional: () => T | Promise<T>,
): Promise<T> {
  try {
    const res = await requestBackend(path);
    return (await res.json()) as T;
  } catch (err) {
    if (isMissingRoute(err)) return provisional();
    throw err;
  }
}

// PROVISÓRIO: estoque de partida do produto, do exemplo do Figma pelo nome
// ou o estoque padrão.
function getBaseStockItem(product: Product, now: Date): StockItem {
  const example = findFigmaExample(product.name);
  if (!example) return { productId: product.id, ...DEFAULT_STOCK };

  const { lastEntry, ...stock } = example.stock;
  return {
    productId: product.id,
    ...stock,
    lastEntry: { ...lastEntry, date: resolveExampleDate(lastEntry.date, now) },
  };
}

// PROVISÓRIO: a data da entrada com hora. Registrada no próprio dia, vale a
// hora do registro ("Hoje, 16:20"); com outro dia, meio-dia, para o fuso não
// trocar a data.
function getEntryDate(movement: StockMovement): string {
  const createdOn = toLocalDateKey(new Date(movement.createdAt));
  return movement.date === createdOn
    ? movement.createdAt
    : `${movement.date}T12:00:00`;
}

function getSupplierName(supplierId: string | null | undefined): string {
  return (
    EXAMPLE_SUPPLIERS.find((supplier) => supplier.id === supplierId)?.name ??
    'Fornecedor não informado'
  );
}

// PROVISÓRIO: o que o backend vai fazer ao receber a movimentação.
function applyMovement(item: StockItem, movement: StockMovement): StockItem {
  const delta = getMovementDelta(
    item.currentStock,
    movement.type,
    movement.quantity,
    movement.direction,
  );
  // O exemplo pode mudar entre uma carga e outra (o produto trocou de nome),
  // e um ajuste antigo tiraria mais do que há: o estoque para no zero.
  const currentStock = Math.max(0, item.currentStock + delta);
  if (movement.type !== 'purchase') return { ...item, currentStock };

  const entryDate = getEntryDate(movement);
  const isLatest =
    item.lastEntry === null ||
    Date.parse(entryDate) >= Date.parse(item.lastEntry.date);
  return {
    ...item,
    currentStock,
    lastEntry: isLatest
      ? {
          date: entryDate,
          supplierName: getSupplierName(movement.supplierId),
          invoiceNumber: movement.invoiceNumber ?? null,
        }
      : item.lastEntry,
  };
}

// PROVISÓRIO: exemplo ou padrão do produto, com o mínimo alterado neste
// navegador e as movimentações dele refeitas na ordem em que entraram. A data da última entrada do exemplo
// anda com o dia ("Hoje, 07:45" volta a ser hoje amanhã) e passaria na
// frente de uma compra registrada ontem: com alguma compra registrada, a
// última entrada sai só das compras.
function buildProductStock(
  product: Product,
  movements: readonly StockMovement[],
  minimums: ReadonlyMap<string, number>,
  now: Date,
): StockItem {
  const productMovements = movements.filter(
    (movement) => movement.productId === product.id,
  );
  const example = getBaseStockItem(product, now);
  const base = {
    ...example,
    minStock: minimums.get(product.id) ?? example.minStock,
  };
  const hasPurchase = productMovements.some(
    (movement) => movement.type === 'purchase',
  );
  return productMovements.reduce(
    applyMovement,
    hasPurchase ? { ...base, lastEntry: null } : base,
  );
}

// PROVISÓRIO: exemplos e padrões sobre os produtos reais, com as
// movimentações guardadas no navegador.
async function buildProvisionalStock(): Promise<StockItem[]> {
  const products = await fetchProducts();
  const movements = readStoredMovements();
  const minimums = readStoredMinimums();
  const now = new Date();
  return products.map((product) =>
    buildProductStock(product, movements, minimums, now),
  );
}

// PROVISÓRIO: os indicadores do Figma, mais os críticos contados na lista e
// as entradas registradas hoje neste navegador.
function buildProvisionalSummary(
  items: readonly StockItem[],
  movements: readonly StockMovement[],
  now: Date,
): StockSummary {
  const today = toLocalDateKey(now);
  const todayEntries = movements.filter(
    (movement) =>
      (movement.type === 'purchase' ||
        (movement.type === 'return' && movement.direction !== 'out')) &&
      movement.date === today,
  );
  const invoiceNumbers = new Set([
    ...EXAMPLE_SUMMARY.todayEntries.invoiceNumbers,
    ...todayEntries.flatMap((movement) =>
      movement.invoiceNumber ? [movement.invoiceNumber] : [],
    ),
  ]);
  // Como na última entrada: o "Hoje, 08:30" do exemplo anda com o dia, então
  // só vale enquanto nenhum inventário foi registrado neste navegador.
  const counts = movements
    .filter((movement) => movement.type === 'inventory')
    .map((movement) => movement.createdAt);
  const lastCountAt =
    counts.length > 0
      ? counts.reduce((latest, date) =>
          Date.parse(date) > Date.parse(latest) ? date : latest,
        )
      : resolveExampleDate(EXAMPLE_SUMMARY.lastCountAt, now);

  return {
    critical: items.filter((item) => getStockSituation(item) === 'critical')
      .length,
    todayEntries: {
      units:
        EXAMPLE_SUMMARY.todayEntries.units +
        todayEntries.reduce((sum, movement) => sum + movement.quantity, 0),
      invoiceNumbers: [...invoiceNumbers],
    },
    inventoryAccuracy: EXAMPLE_SUMMARY.inventoryAccuracy,
    lastCountAt,
    lastInventoryAt: resolveExampleDate(EXAMPLE_SUMMARY.lastInventoryAt, now),
  };
}

export function fetchStockItems(): Promise<StockItem[]> {
  return getOrProvisional(STOCK_PATH, buildProvisionalStock);
}

export function fetchSuppliers(): Promise<Supplier[]> {
  return getOrProvisional(SUPPLIERS_PATH, () => [...EXAMPLE_SUPPLIERS]);
}

export function fetchStockLocations(): Promise<StockLocation[]> {
  return getOrProvisional(STOCK_LOCATIONS_PATH, () => [...EXAMPLE_LOCATIONS]);
}

export function fetchStockMovements(): Promise<StockMovement[]> {
  return getOrProvisional(STOCK_MOVEMENTS_PATH, readStoredMovements);
}

/**
 * Indicadores da tela. `items` só é usado sem a rota, para contar os
 * críticos na mesma lista que a tela mostra.
 */
export function fetchStockSummary(
  items: readonly StockItem[],
): Promise<StockSummary> {
  return getOrProvisional(STOCK_SUMMARY_PATH, () =>
    buildProvisionalSummary(items, readStoredMovements(), new Date()),
  );
}

export async function fetchStockOverview(): Promise<StockOverview> {
  const [items, suppliers, locations] = await Promise.all([
    fetchStockItems(),
    fetchSuppliers(),
    fetchStockLocations(),
  ]);
  const summary = await fetchStockSummary(items);
  return { items, suppliers, locations, summary };
}

// PROVISÓRIO: confere e guarda a movimentação como o backend faria,
// inclusive com os mesmos códigos de erro do contrato.
async function registerProvisionalMovement(
  input: StockMovementInput,
): Promise<StockItem> {
  const product = (await fetchProducts()).find(
    (candidate) => candidate.id === input.productId,
  );
  if (!product) {
    throw new BackendRequestError(
      HTTP_STATUS.NOT_FOUND,
      STOCK_MOVEMENTS_PATH,
      'Produto não encontrado.',
    );
  }
  const movements = readStoredMovements();
  const minimums = readStoredMinimums();
  const now = new Date();
  const item = buildProductStock(product, movements, minimums, now);
  if (
    validateStockMovement(
      item.currentStock,
      input.type,
      input.quantity,
      input.direction,
    )
  ) {
    throw new BackendRequestError(
      HTTP_STATUS.BAD_REQUEST,
      STOCK_MOVEMENTS_PATH,
      'quantity inválida.',
    );
  }

  const delta = getMovementDelta(
    item.currentStock,
    input.type,
    input.quantity,
    input.direction,
  );
  const movement: StockMovement = {
    ...input,
    id: createMovementId(),
    createdAt: now.toISOString(),
    previousStock: item.currentStock,
    resultingStock: item.currentStock + delta,
  };
  saveStoredMovement(movement);
  // Refaz o produto com a movimentação nova, como na próxima carga: a
  // primeira compra também tira a última entrada do exemplo.
  return buildProductStock(product, [...movements, movement], minimums, now);
}

/** Registra a movimentação e devolve o estoque do produto atualizado. */
export async function registerStockMovement(
  input: StockMovementInput,
): Promise<StockItem> {
  try {
    const res = await requestBackend(STOCK_MOVEMENTS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await res.json()) as StockItem;
  } catch (err) {
    if (isUnknownRoute(err)) return registerProvisionalMovement(input);
    throw err;
  }
}

// PROVISÓRIO: confere e guarda o mínimo como o backend faria, com os mesmos
// códigos de erro do contrato.
async function updateProvisionalMinStock(
  productId: string,
  minStock: number,
  path: string,
): Promise<StockItem> {
  const product = (await fetchProducts()).find(
    (candidate) => candidate.id === productId,
  );
  if (!product) {
    throw new BackendRequestError(
      HTTP_STATUS.NOT_FOUND,
      path,
      'Produto não encontrado.',
    );
  }
  if (!isValidMinStock(minStock)) {
    throw new BackendRequestError(
      HTTP_STATUS.BAD_REQUEST,
      path,
      'minStock inválido.',
    );
  }
  saveStoredMinimum(productId, minStock);
  return buildProductStock(
    product,
    readStoredMovements(),
    readStoredMinimums(),
    new Date(),
  );
}

/** Grava o mínimo do produto e devolve o estoque dele atualizado. */
export async function updateStockMinimum(
  productId: string,
  minStock: number,
): Promise<StockItem> {
  const path = `${STOCK_PATH}/${encodeURIComponent(productId)}`;
  try {
    const res = await requestBackend(path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minStock }),
    });
    return (await res.json()) as StockItem;
  } catch (err) {
    // Como no POST: o 404 de produto inexistente continua sendo erro.
    if (isUnknownRoute(err)) {
      return updateProvisionalMinStock(productId, minStock, path);
    }
    throw err;
  }
}
