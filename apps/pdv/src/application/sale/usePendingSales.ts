import { useCallback, useEffect, useState } from 'react';
import {
  fetchPendingSalesStatus,
  type PendingSalesStatus,
} from '../../infrastructure/api/salesApi.js';

/** "N pendente" do topo: vendas ainda não enviadas ao backend principal. */
export function usePendingSales() {
  const [status, setStatus] = useState<PendingSalesStatus>({
    count: 0,
    localApiAvailable: true,
  });

  const refresh = useCallback(async () => {
    setStatus(await fetchPendingSalesStatus());
  }, []);

  useEffect(() => {
    let active = true;
    fetchPendingSalesStatus().then((loaded) => {
      if (active) setStatus(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  return { ...status, refresh };
}
