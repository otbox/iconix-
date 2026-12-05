import { useCallback, useEffect, useState } from 'react';
import type { Fiado, NewFiado } from '../../domain/fiado/fiado.types.js';
import {
  createFiado,
  fetchFiados,
  markFiadoAsPaid,
} from '../../infrastructure/api/fiadoApi.js';

interface UseFiadosResult {
  /** Os pendentes, pela data prevista (quem vence primeiro). */
  fiados: Fiado[];
  loading: boolean;
  error: string | null;
  reload: () => void;
  /** Anota e busca a lista de novo; a recusa do backend sobe ao formulário. */
  addFiado: (fiado: NewFiado) => Promise<Fiado>;
  /** Marca como pago e tira da lista; o erro sobe para a tela avisar. */
  payFiado: (id: string) => Promise<Fiado>;
}

const LOAD_ERROR = 'Não foi possível carregar os fiados.';

// Lista de fiados pendentes (GET /api/v1/fiados?filter=pending).
export function useFiados(): UseFiadosResult {
  const [fiados, setFiados] = useState<Fiado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Cada troca refaz a busca (Tentar novamente, fiado novo).
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchFiados('pending')
      .then((list) => {
        if (active) setFiados(list);
      })
      .catch(() => {
        if (active) setError(LOAD_ERROR);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [version]);

  // O "carregando" volta na hora do pedido, não dentro do efeito.
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((v) => v + 1);
  }, []);

  const addFiado = useCallback(
    async (fiado: NewFiado) => {
      const created = await createFiado(fiado);
      reload();
      return created;
    },
    [reload],
  );

  const payFiado = useCallback(async (id: string) => {
    const paid = await markFiadoAsPaid(id);
    setFiados((list) => list.filter((fiado) => fiado.id !== id));
    return paid;
  }, []);

  return { fiados, loading, error, reload, addFiado, payFiado };
}
