import { createPortal } from 'react-dom';
import {
  formatBarcode,
  formatCode,
} from '../../../domain/product/productCodes.js';
import styles from './LabelSheet.module.css';

/** O que vai na etiqueta de gôndola de um produto. */
export interface ProductLabel {
  id: string;
  name: string;
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  /** Sem o "#", como no domínio. */
  code: string;
  barcode: string | null;
}

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// Folha das etiquetas, só para a impressão: na tela ela não aparece, e na
// impressão só ela aparece (veja o módulo CSS). Fica direto no body para a
// regra de impressão esconder o resto da página.
export function LabelSheet({ labels }: { labels: readonly ProductLabel[] }) {
  return createPortal(
    <section className={styles.sheet} aria-label="Etiquetas para impressão">
      {labels.map((label) => (
        <article
          key={label.id}
          className={styles.label}
          aria-label={label.name}
        >
          <p className={styles.name}>{label.name}</p>
          <p className={styles.price}>
            {priceFormatter.format(label.cashPrice / 100)}
          </p>
          <p className={styles.codes}>
            <span>{formatCode(label.code)}</span>
            <span>EAN {formatBarcode(label.barcode)}</span>
          </p>
        </article>
      ))}
    </section>,
    document.body,
  );
}
