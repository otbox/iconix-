import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ProductLabel } from './LabelSheet.js';

/**
 * Abre a impressão do navegador com as etiquetas. A folha entra na página
 * antes do window.print (flushSync) e sai quando a impressão termina.
 */
export function useLabelPrinting() {
  const [labels, setLabels] = useState<ProductLabel[] | null>(null);

  useEffect(() => {
    const clear = () => setLabels(null);
    window.addEventListener('afterprint', clear);
    return () => window.removeEventListener('afterprint', clear);
  }, []);

  const print = useCallback((toPrint: ProductLabel[]) => {
    flushSync(() => setLabels(toPrint));
    window.print();
  }, []);

  return { labels, print };
}
