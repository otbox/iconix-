import { useCallback, useEffect, useRef, useState } from 'react';
import { describeResendSummary } from '../../domain/sale/sync.js';
import {
  flushUnsentSales,
  readPendingStatus,
  readUnsentSales,
  resendPendingSales,
} from '../../infrastructure/api/salesApi.js';

/**
 * De quanto em quanto tempo o topo confere as pendentes. A API local manda
 * as vendas ao sistema central sozinha (a fila dela); aqui o caixa só passa
 * para ela as que ficaram no navegador e atualiza o "N pendente".
 */
export const PENDING_REFRESH_MS = 15_000;

/**
 * Topo do caixa: "N pendente" (vendas que o backend principal ainda não
 * aceitou, pela API local, mais as que ficaram no navegador), o "Reenviar
 * pendentes" com o resultado do último reenvio e o aviso de API local fora
 * do ar. O contador volta a zero sozinho quando a fila da API local envia.
 */
export function usePendingSales() {
  // As do navegador já contam antes de a API local responder.
  const [count, setCount] = useState(() => readUnsentSales().length);
  const [localApiAvailable, setLocalApiAvailable] = useState(true);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const mounted = useRef(true);
  const resendingRef = useRef(false);

  // Passa as vendas do navegador para a API local (se ela voltou) e lê o
  // contador. Não roda junto com o "Reenviar pendentes".
  const update = useCallback(async () => {
    if (resendingRef.current) return;
    if (readUnsentSales().length > 0) await flushUnsentSales();
    const status = await readPendingStatus();
    if (!mounted.current || resendingRef.current) return;
    setCount(status.count);
    setLocalApiAvailable(status.localApiAvailable);
  }, []);

  useEffect(() => {
    mounted.current = true;
    void update();
    const timer = window.setInterval(() => void update(), PENDING_REFRESH_MS);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
    };
  }, [update]);

  // Depois de uma venda nova, o resultado do último reenvio já não vale.
  const refresh = useCallback(async () => {
    setResendMessage(null);
    await update();
  }, [update]);

  const resend = useCallback(async () => {
    resendingRef.current = true;
    setResending(true);
    setResendMessage(null);
    try {
      const summary = await resendPendingSales();
      const status = await readPendingStatus();
      if (!mounted.current) return;
      setCount(status.count);
      setLocalApiAvailable(status.localApiAvailable);
      setResendMessage(describeResendSummary(summary));
    } finally {
      resendingRef.current = false;
      if (mounted.current) setResending(false);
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
