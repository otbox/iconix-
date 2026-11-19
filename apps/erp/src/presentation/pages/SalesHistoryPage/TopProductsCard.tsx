import type { TopProduct } from '../../../domain/sale/sale.types.js';
import styles from './SalesHistoryPage.module.css';
import { formatCents } from './salesFormat.js';
import { IconTrophy } from './SalesIcons.js';

type TopProductsCardProps = {
  /** Null enquanto carrega ou com erro. */
  products: TopProduct[] | null;
  loading: boolean;
};

// "Mais Vendidos no Período": ranking por unidades, com a barra relativa ao
// primeiro colocado.
export function TopProductsCard({ products, loading }: TopProductsCardProps) {
  const top = products?.[0]?.quantity ?? 0;
  return (
    <section
      className={styles.card}
      aria-labelledby="top-products-title"
      aria-busy={loading}
    >
      <header className={styles.cardHeader}>
        <h2 id="top-products-title" className={styles.cardTitle}>
          <IconTrophy />
          Mais Vendidos no Período
        </h2>
        <span className={styles.cardCaption}>Por unidades vendidas</span>
      </header>

      {loading && (
        <div className={styles.skeleton} aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => (
            <span key={i} className={styles.skeletonBar} />
          ))}
        </div>
      )}

      {products && products.length === 0 && (
        <p className={styles.cardEmpty}>
          Sem vendas no período para montar o ranking.
        </p>
      )}

      {products && products.length > 0 && (
        <ol className={styles.ranking}>
          {products.map((product, index) => (
            <li key={product.productId} className={styles.rankItem}>
              <div className={styles.rankLine}>
                <span className={styles.rankPosition} aria-hidden="true">
                  {index + 1}
                </span>
                <span className={styles.rankName}>{product.name}</span>
                <span className={styles.rankUnits}>{product.quantity} un</span>
                <span className={styles.rankTotal}>
                  {formatCents(product.total)}
                </span>
              </div>
              <span className={styles.rankTrack} aria-hidden="true">
                <span
                  className={styles.rankBar}
                  style={{
                    width: `${top > 0 ? (product.quantity / top) * 100 : 0}%`,
                  }}
                />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
