import type { ReactNode } from 'react';
import type { CatalogProduct } from '../../types.js';
import { ProductCard } from '../ProductCard/ProductCard.js';
import styles from './ProductGrid.module.css';

type ProductGridProps = {
  products: CatalogProduct[];
  cartProductIds: ReadonlySet<string>;
  onToggleCart: (product: CatalogProduct) => void;
  // Célula a mais depois dos produtos (ex.: o card "Procurando mais?").
  extraItem?: ReactNode;
};

export function ProductGrid({
  products,
  cartProductIds,
  onToggleCart,
  extraItem,
}: ProductGridProps) {
  return (
    <ul className={styles.grid}>
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard
            product={product}
            isInCart={cartProductIds.has(product.id)}
            onToggleCart={onToggleCart}
          />
        </li>
      ))}
      {extraItem && <li className={styles.extraItem}>{extraItem}</li>}
    </ul>
  );
}

const SKELETON_CARD_COUNT = 4;

export function ProductGridSkeleton() {
  return (
    <>
      <p role="status" className="visually-hidden">
        Carregando produtos…
      </p>
      <ul className={styles.grid} aria-hidden="true">
        {Array.from({ length: SKELETON_CARD_COUNT }, (_, index) => (
          <li key={index} className={styles.skeletonCard}>
            <div className={styles.skeletonImage} />
            <div className={styles.skeletonLine} />
            <div className={`${styles.skeletonLine} ${styles.short}`} />
          </li>
        ))}
      </ul>
    </>
  );
}
