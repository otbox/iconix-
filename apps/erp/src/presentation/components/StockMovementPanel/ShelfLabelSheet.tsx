import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  formatBarcode,
  formatSku,
} from '../../../domain/product/productCodes.js';
import styles from './ShelfLabelSheet.module.css';

/** O que vai na etiqueta de gôndola/balcão de um produto. */
export interface ShelfLabel {
  productId: string;
  name: string;
  sellingPrice: number; // centavos
  sku: string;
  barcode: string | null;
}

interface ShelfLabelSheetProps {
  labels: readonly ShelfLabel[];
  /** Chamado quando a janela de impressão fecha. */
  onPrinted: () => void;
}

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// Folha de etiquetas que o painel manda imprimir depois de gravar, quando a
// caixa "Imprimir etiquetas" está marcada. Na tela ela não aparece; na
// impressão, só ela vai para o papel. Sem impressora térmica ligada ao ERP,
// quem imprime é o navegador (window.print). Quando a #132 entrar, esta
// folha dá lugar à etiqueta de lá, para as duas telas imprimirem igual.
export function ShelfLabelSheet({ labels, onPrinted }: ShelfLabelSheetProps) {
  const onPrintedRef = useRef(onPrinted);
  useEffect(() => {
    onPrintedRef.current = onPrinted;
  });
  // O StrictMode do `pnpm dev` roda o efeito duas vezes: sem isto, a janela
  // de impressão abriria de novo.
  const printedRef = useRef<readonly ShelfLabel[] | null>(null);

  // O efeito roda depois que a folha está na página, então a impressão já a
  // encontra. Ao fechar a janela (afterprint), a folha sai.
  useEffect(() => {
    const handleAfterPrint = () => onPrintedRef.current();
    window.addEventListener('afterprint', handleAfterPrint);
    if (printedRef.current !== labels) {
      printedRef.current = labels;
      window.print();
    }
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, [labels]);

  return createPortal(
    <div className={styles.sheet} data-label-sheet="">
      {labels.map((label) => (
        <article key={label.productId} className={styles.label}>
          <p className={styles.name}>{label.name}</p>
          <p className={styles.price}>
            {priceFormatter.format(label.sellingPrice / 100)}
          </p>
          <p className={styles.codes}>
            {formatSku(label.sku)} • EAN {formatBarcode(label.barcode)}
          </p>
        </article>
      ))}
    </div>,
    document.body,
  );
}
