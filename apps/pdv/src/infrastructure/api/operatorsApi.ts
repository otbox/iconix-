import type { Operator } from '../../domain/terminal/operator.types.js';
import { readStoredJson, writeStoredJson } from '../browser/browserStorage.js';
import { requestBackend } from './backendApi.js';

const STORAGE_KEYS = {
  /** Última lista do backend: o caixa escolhe o operador mesmo sem internet. */
  operators: 'pdv.operators',
  /** Operador escolhido, lembrado até alguém trocar. */
  selected: 'pdv.operator',
} as const;

export type OperatorList = {
  operators: Operator[];
  /** true quando o backend não respondeu e a lista é a guardada no terminal. */
  fromCache: boolean;
};

function isOperator(value: unknown): value is Operator {
  const operator = value as Partial<Operator> | null;
  return (
    typeof operator?.id === 'string' &&
    typeof operator.name === 'string' &&
    operator.name.trim() !== ''
  );
}

function toOperators(value: unknown): Operator[] {
  return Array.isArray(value)
    ? value.filter(isOperator).map(({ id, name }) => ({ id, name }))
    : [];
}

export class OperatorsUnavailableError extends Error {
  constructor() {
    super(
      'O sistema central não respondeu e não há lista de operadores guardada.',
    );
    this.name = 'OperatorsUnavailableError';
  }
}

/**
 * GET /api/v1/operators (só os ativos, leitura aberta). A lista fica
 * guardada no terminal; sem o backend, volta a guardada. Sem nenhuma das
 * duas, lança OperatorsUnavailableError.
 */
export async function listOperators(): Promise<OperatorList> {
  try {
    const response = await requestBackend('/api/v1/operators');
    const operators = toOperators(await response.json());
    writeStoredJson(STORAGE_KEYS.operators, operators);
    return { operators, fromCache: false };
  } catch {
    const cached = toOperators(
      readStoredJson<unknown>(STORAGE_KEYS.operators, null),
    );
    if (cached.length === 0) throw new OperatorsUnavailableError();
    return { operators: cached, fromCache: true };
  }
}

export function readSelectedOperator(): Operator | null {
  const stored = readStoredJson<unknown>(STORAGE_KEYS.selected, null);
  return isOperator(stored) ? { id: stored.id, name: stored.name } : null;
}

/** Se o navegador não deixar guardar, o operador vale só até fechar o caixa. */
export function saveSelectedOperator(operator: Operator): void {
  writeStoredJson(STORAGE_KEYS.selected, operator);
}
