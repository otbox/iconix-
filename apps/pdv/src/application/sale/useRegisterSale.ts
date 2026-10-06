import { useCallback, useState } from 'react';
import type {
  RegisteredSale,
  SaleDraft,
} from '../../domain/sale/sale.types.js';
import { registerSale } from '../../infrastructure/api/salesApi.js';

/** Grava a venda no terminal e informa se está gravando ou se falhou. */
export function useRegisterSale() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const register = useCallback(
    async (draft: SaleDraft): Promise<RegisteredSale | null> => {
      setSaving(true);
      setError(null);
      try {
        return await registerSale(draft);
      } catch {
        setError(
          'Não foi possível gravar a venda: a API local e o sistema central não responderam e o navegador não deixou guardar. Tente de novo.',
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);

  return { register, saving, error, clearError };
}
