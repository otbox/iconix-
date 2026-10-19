// PROVISÓRIO: movimentações de estoque guardadas só neste navegador,
// enquanto POST /api/v1/stock/movements responde 404. Guardar a lista (e não
// o estoque final) deixa refazer as contas sobre os exemplos a cada carga, e
// é o mesmo formato que GET /api/v1/stock/movements vai devolver. Apagar
// junto com a pasta provisional/ (ver figmaExamples.ts).
import type {
  StockMovement,
  StockMovementType,
} from '../../../domain/stock/stock.types.js';

const STOCK_MOVEMENTS_KEY = 'iconix.erp.movimentacoesEstoqueProvisorias';

// A venda ('sale') não está aqui: só o backend a grava.
const MOVEMENT_TYPES: readonly StockMovementType[] = [
  'purchase',
  'return',
  'adjustment',
  'breakage',
  'inventory',
];

// Navegação privada ou dados do site bloqueados fazem o localStorage falhar.
// Aí as movimentações ficam só na memória: valem até a página recarregar.
const unsavedMovements: StockMovement[] = [];

// O que vem do armazenamento pode ter sido editado à mão ou gravado por uma
// versão antiga: só entra o que tem os campos usados nas contas.
function isStoredMovement(value: unknown): value is StockMovement {
  if (typeof value !== 'object' || value === null) return false;
  const movement = value as Partial<StockMovement>;
  return (
    typeof movement.id === 'string' &&
    typeof movement.productId === 'string' &&
    MOVEMENT_TYPES.includes(movement.type as StockMovementType) &&
    typeof movement.quantity === 'number' &&
    Number.isFinite(movement.quantity) &&
    typeof movement.date === 'string' &&
    typeof movement.createdAt === 'string' &&
    // Gravada antes do sentido existir, fica sem ele (o de sempre do tipo).
    (movement.direction == null ||
      movement.direction === 'in' ||
      movement.direction === 'out')
  );
}

function readSavedMovements(): StockMovement[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STOCK_MOVEMENTS_KEY) ?? '[]',
    );
    return Array.isArray(saved) ? saved.filter(isStoredMovement) : [];
  } catch {
    return [];
  }
}

/** Todas as movimentações provisórias, na ordem em que foram registradas. */
export function readStoredMovements(): StockMovement[] {
  return [...readSavedMovements(), ...unsavedMovements];
}

export function saveStoredMovement(movement: StockMovement): void {
  try {
    localStorage.setItem(
      STOCK_MOVEMENTS_KEY,
      JSON.stringify([...readSavedMovements(), movement]),
    );
  } catch {
    unsavedMovements.push(movement);
  }
}

// O crypto.randomUUID só existe em HTTPS ou no localhost: o ERP aberto no
// celular pelo IP da rede local cai no plano B.
export function createMovementId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}
