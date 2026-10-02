import { Link, useLocation } from 'react-router';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductCard.module.css';

type ProductCardProps = {
  product: CatalogProduct;
};

export function ProductCard({ product }: ProductCardProps) {
  const { search } = useLocation();

  return (
    <article className={styles.card}>
      <ProductImage src={product.imageUrl} alt={product.name} />
      <div className={styles.info}>
        <p className={styles.category}>{product.category}</p>
        <h3 className={styles.name}>
          {/* O link fica só no nome (é o que o leitor de tela anuncia), mas
              o ::after dele cobre o card todo para o toque funcionar. */}
          <Link
            to={getProductDetailsPath(product.id)}
            state={createShowcaseReturnState(search)}
            className={styles.link}
          >
            {product.name}
          </Link>
        </h3>
        <p className={styles.price}>
          {formatPriceInCents(product.sellingPrice)}
        </p>
      </div>
    </article>
  );
}
