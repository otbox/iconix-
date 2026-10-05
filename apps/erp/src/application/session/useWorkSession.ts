import { useCallback, useEffect, useState } from 'react';
import type { Store, WorkSession } from '../../domain/session/session.types.js';
import {
  fetchWorkSession,
  readSelectedStoreId,
  saveSelectedStoreId,
} from '../../infrastructure/api/sessionApi.js';

interface UseWorkSessionResult {
  // null enquanto carrega ou se o backend falhar: a moldura esconde o que
  // depende da sessão em vez de inventar um operador.
  session: WorkSession | null;
  currentStore: Store | null;
  selectStore: (id: string) => void;
}

// Carregada uma vez pelo AppLayout e repassada ao topo e ao menu lateral,
// para as duas partes da moldura não buscarem a mesma coisa.
export function useWorkSession(): UseWorkSessionResult {
  const [session, setSession] = useState<WorkSession | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState(readSelectedStoreId);

  useEffect(() => {
    let active = true;
    fetchWorkSession()
      .then((loaded) => {
        if (active) setSession(loaded);
      })
      .catch(() => {
        // Sem sessão, a moldura continua funcionando sem esses dados.
      });
    return () => {
      active = false;
    };
  }, []);

  const selectStore = useCallback((id: string) => {
    setSelectedStoreId(id);
    saveSelectedStoreId(id);
  }, []);

  // Uma loja guardada que não existe mais (ou nenhuma escolha) cai na
  // primeira da lista.
  const stores = session?.stores ?? [];
  const currentStore =
    stores.find((store) => store.id === selectedStoreId) ?? stores[0] ?? null;

  return { session, currentStore, selectStore };
}
