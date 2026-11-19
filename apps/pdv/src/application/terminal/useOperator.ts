import { useCallback, useEffect, useRef, useState } from 'react';
import type { Operator } from '../../domain/terminal/operator.types.js';
import {
  listOperators,
  readSelectedOperator,
  saveSelectedOperator,
} from '../../infrastructure/api/operatorsApi.js';

export type OperatorListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; operators: Operator[]; fromCache: boolean };

/**
 * Operador do caixa: o escolhido (lembrado até alguém trocar) e a lista do
 * GET /api/v1/operators para a escolha, com carregando e erro. `reload`
 * busca a lista de novo ("Tentar novamente").
 */
export function useOperator() {
  const [operator, setOperator] = useState<Operator | null>(
    readSelectedOperator,
  );
  const [list, setList] = useState<OperatorListState>({ status: 'loading' });
  const lastRequest = useRef(0);

  // Só a carga mais recente atualiza a tela.
  const load = useCallback((): Promise<void> => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    const isLatest = () => request === lastRequest.current;
    return listOperators().then(
      (loaded) => {
        if (isLatest()) setList({ status: 'ready', ...loaded });
      },
      () => {
        if (isLatest()) setList({ status: 'error' });
      },
    );
  }, []);

  const reload = useCallback(() => {
    setList({ status: 'loading' });
    return load();
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  const select = useCallback((next: Operator) => {
    saveSelectedOperator(next);
    setOperator(next);
  }, []);

  return { operator, list, reload, select };
}
