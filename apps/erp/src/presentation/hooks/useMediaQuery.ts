import { useCallback, useSyncExternalStore } from 'react';

// Mesmo corte de celular dos módulos CSS (abaixo de 768px). Ele se repete
// aqui porque var() não funciona dentro de @media.
export const PHONE_MEDIA_QUERY = '(max-width: 767px)';

// Diz se a tela atende à media query e acompanha as mudanças (girar o
// aparelho, redimensionar a janela). O jsdom dos testes não tem matchMedia:
// sem ele, vale false, ou seja, a tela de computador.
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQueryList = window.matchMedia?.(query);
      mediaQueryList?.addEventListener('change', onChange);
      return () => mediaQueryList?.removeEventListener('change', onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
  );
}
