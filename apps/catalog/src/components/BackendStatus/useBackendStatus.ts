import { useEffect, useState } from 'react';
import { fetchBackendHealth } from '../../services/backendApi.js';

export type BackendStatus =
  | { state: 'checking' }
  | { state: 'online'; message: string }
  | { state: 'offline' };

export function useBackendStatus(): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>({ state: 'checking' });

  useEffect(() => {
    // Cancela a requisição se o componente sair da tela antes da resposta
    // (e no double-mount do StrictMode em dev), evitando setState órfão.
    const controller = new AbortController();

    fetchBackendHealth(controller.signal)
      .then((message) => setStatus({ state: 'online', message }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        console.error('Falha ao verificar a conexão com o backend', { error });
        setStatus({ state: 'offline' });
      });

    return () => controller.abort();
  }, []);

  return status;
}
