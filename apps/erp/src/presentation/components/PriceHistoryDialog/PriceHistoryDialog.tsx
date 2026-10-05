import { usePriceHistory } from '../../../application/product/usePriceHistory.js';
import type { Product } from '../../../domain/product/product.types.js';
import { Badge } from '../Badge/Badge.js';
import { Button } from '../Button/Button.js';
import { Dialog } from '../Dialog/Dialog.js';
import styles from './PriceHistoryDialog.module.css';

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

interface PriceHistoryDialogProps {
  product: Product;
  onClose: () => void;
}

// Histórico de preço da linha (ícone de relógio). O Figma só desenha o
// ícone: o diálogo é uma lista simples, do preço atual para os mais antigos.
// Hoje o histórico vem dos dados provisórios (usePriceHistory).
export function PriceHistoryDialog({
  product,
  onClose,
}: PriceHistoryDialogProps) {
  const { entries, loading, error, reload } = usePriceHistory(product);
  const newestFirst = [...entries].reverse();

  return (
    <Dialog
      title="Histórico de preço"
      description={product.name}
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      {loading && <p className={styles.message}>Carregando histórico...</p>}
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <Button variant="tonal" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )}
      {!loading && !error && (
        <ol
          className={styles.list}
          aria-label="Preços, do atual ao mais antigo"
        >
          {newestFirst.map((entry, index) => (
            <li key={`${entry.changedAt}-${index}`} className={styles.item}>
              <span className={styles.date}>
                {dateFormatter.format(new Date(entry.changedAt))}
              </span>
              <span className={styles.prices}>
                <span className={styles.price}>
                  {priceFormatter.format(entry.sellingPrice / 100)}
                </span>
                {entry.costPrice !== null && (
                  <span className={styles.cost}>
                    Custo {priceFormatter.format(entry.costPrice / 100)}
                  </span>
                )}
              </span>
              {index === 0 && <Badge variant="active">Atual</Badge>}
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  );
}
