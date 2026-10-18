import { useCallback, useEffect, useState } from 'react';
import { describeResendSummary } from '../../domain/sale/sync.js';
import {
  countPendingSales,
  resendPendingSales,
} from '../../infrastructure/api/backendSalesApi.js';
import { isLocalApiAvailable } from '../../infrastructure/api/salesApi.js';

/**
 * Topo do caixa: "N pendente" (vendas que o backend principal ainda não
 * aceitou), o "Reenviar pendentes" com o resultado do último reenvio e o
 * aviso de API local fora do ar.
 */
export function usePendingSales() {
  // As pendentes ficam no próprio terminal: o contador não espera a rede.
  const [count, setCount] = useState(countPendingSales);
  const [localApiAvailable, setLocalApiAvailable] = useState(true);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  // Depois de uma venda nova, o resultado do último reenvio já não vale.
  const refresh = useCallback(async () => {
    setCount(countPendingSales());
    setResendMessage(null);
    setLocalApiAvailable(await isLocalApiAvailable());
  }, []);

  useEffect(() => {
    let active = true;
    isLocalApiAvailable().then((available) => {
      if (active) setLocalApiAvailable(available);
    });
    return () => {
      active = false;
    };
  }, []);

  const resend = useCallback(async () => {
    setResending(true);
    setResendMessage(null);
    try {
      const summary = await resendPendingSales();
      setCount(countPendingSales());
      setResendMessage(describeResendSummary(summary));
    } finally {
      setResending(false);
    }
  }, []);

  const dismissResendMessage = useCallback(() => setResendMessage(null), []);

  return {
    count,
    localApiAvailable,
    refresh,
    resend,
    resending,
    resendMessage,
    dismissResendMessage,
  };
}
