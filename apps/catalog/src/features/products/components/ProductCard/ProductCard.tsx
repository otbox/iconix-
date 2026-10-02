import { ShoppingCartMinus, ShoppingCartPlus } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductCard.module.css';

type ProductCardProps = {
  product: CatalogProduct;
  isInCart: boolean;
  onToggleCart: (product: CatalogProduct) => void;
};

export function ProductCard({
  product,
  isInCart,
  onToggleCart,
}: ProductCardProps) {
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
        <div className={styles.priceRow}>
          <p className={styles.price}>
            {formatPriceInCents(product.sellingPrice)}
          </p>
          {/* O nome do botão já diz o que o toque faz (adicionar ou remover),
              por isso não usa aria-pressed: com ele o nome teria que ficar
              fixo, e o leitor de tela anunciaria "Remover..., pressionado". */}
          <button
            type="button"
            className={
              isInCart
                ? `${styles.cartButton} ${styles.inCart}`
                : styles.cartButton
            }
            aria-label={
              isInCart
                ? `Remover ${product.name} do carrinho`
                : `Adicionar ${product.name} ao carrinho`
            }
            onClick={() => onToggleCart(product)}
          >
            {isInCart ? <ShoppingCartMinus /> : <ShoppingCartPlus />}
          </button>
        </div>
      </div>
    </article>
  );
}
