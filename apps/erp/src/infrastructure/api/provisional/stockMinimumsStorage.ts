// PROVISÓRIO: mínimos de estoque alterados neste navegador, enquanto
// PATCH /api/v1/stock/:productId responde 404. Fica só o que o Sergio
// mudou, pelo id do produto; o resto continua com o mínimo do exemplo do
// Figma ou o padrão. Apagar junto com a pasta provisional/ (ver
// figmaExamples.ts).
import { isValidMinStock } from '../../../domain/stock/stockRules.js';

const STOCK_MINIMUMS_KEY = 'iconix.erp.minimosEstoqueProvisorios';

// Como nas movimentações: sem localStorage (navegação privada, dados do
// site bloqueados), o mínimo vale só até a página recarregar.
const unsavedMinimums = new Map<string, number>();

// O que vem do armazenamento pode ter sido editado à mão: só entra o mínimo
// que a tela também aceitaria.
function readSavedMinimums(): Map<string, number> {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STOCK_MINIMUMS_KEY) ?? '{}',
    );
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) {
      return new Map();
    }
    return new Map(
      Object.entries(saved).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === 'number' && isValidMinStock(entry[1]),
      ),
    );
  } catch {
    return new Map();
  }
}

/** Os mínimos alterados, pelo id do produto. */
export function readStoredMinimums(): Map<string, number> {
  return new Map([...readSavedMinimums(), ...unsavedMinimums]);
}

export function saveStoredMinimum(productId: string, minStock: number): void {
  try {
    const minimums = readSavedMinimums();
    minimums.set(productId, minStock);
    localStorage.setItem(
      STOCK_MINIMUMS_KEY,
      JSON.stringify(Object.fromEntries(minimums)),
    );
    unsavedMinimums.delete(productId);
  } catch {
    unsavedMinimums.set(productId, minStock);
  }
}
