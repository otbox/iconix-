import { formatPriceInCents } from '../../formatPrice.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductCard.module.css';

type ProductCardProps = {
  product: CatalogProduct;
};

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className={styles.card}>
      <ProductImage src={product.imageUrl} alt={product.name} />
      <div className={styles.info}>
        <p className={styles.category}>{product.category}</p>
        <h3 className={styles.name}>{product.name}</h3>
        <p className={styles.price}>
          {formatPriceInCents(product.sellingPrice)}
        </p>
      </div>
    </article>
  );
}
