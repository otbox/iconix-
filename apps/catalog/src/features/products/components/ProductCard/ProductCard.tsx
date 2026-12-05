import { ShoppingCartMinus, ShoppingCartPlus } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { formatPriceInCents } from '../../formatPrice.js';
import { getProductExtras } from '../../placeholders/productExtras.js';
import { getProductPromotion } from '../../promotion.js';
import { createShowcaseReturnState } from '../../showcaseReturn.js';
import type { CatalogProduct } from '../../types.js';
import { ProductImage } from '../ProductImage/ProductImage.js';
import styles from './ProductCard.module.css';

type ProductCardProps = {
  product: CatalogProduct;
  isInCart: boolean;
  onToggleCart: (product: CatalogProduct) => void;
};

function getCartButtonClassName(isInCart: boolean, isOnSale: boolean) {
  if (isInCart) return `${styles.cartButton} ${styles.inCart}`;
  if (isOnSale) return `${styles.cartButton} ${styles.onSale}`;
  return styles.cartButton;
}

export function ProductCard({
  product,
  isInCart,
  onToggleCart,
}: ProductCardProps) {
  const { search } = useLocation();
  // Dado provisório: o estoque vem de placeholders/. A promoção já vem do
  // backend (preço "de" e fim), só enquanto ela vale.
  const { stockStatus } = getProductExtras(product);
  const promotion = getProductPromotion(product);
  const isOnSale = promotion !== null;
  const isOutOfStock = stockStatus === 'out_of_stock';
  // Esgotado não entra no carrinho; se já estava lá (esgotou depois), o botão
  // continua servindo para tirá-lo.
  const isCartButtonDisabled = isOutOfStock && !isInCart;

  return (
    <article className={styles.card}>
      <div className={styles.media}>
        <ProductImage src={product.imageUrl} alt={product.name} />
        {isOutOfStock ? (
          <span className={`${styles.saleTag} ${styles.outOfStockTag}`}>
            Esgotado
          </span>
        ) : (
          promotion && (
            <span className={styles.saleTag}>
              -{promotion.discountPercent}%
            </span>
          )
        )}
      </div>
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
          <div className={styles.priceGroup}>
            <p className={styles.price}>
              {/* Nem todo leitor de tela avisa que um texto está riscado: o
                  "de ... por ..." escondido faz ele ler os dois preços certo. */}
              {promotion && (
                <>
                  <span className="visually-hidden">de </span>
                  <s className={styles.originalPrice}>
                    {formatPriceInCents(promotion.originalPixPriceInCents)}
                  </s>
                  <span className="visually-hidden"> por </span>
                </>
              )}
              <span className={styles.currentPrice}>
                {formatPriceInCents(product.pixPrice)}
              </span>
            </p>
            {/* Preço do cartão sempre visível, com menos destaque que o
                Pix/dinheiro (decisão da equipe, confirmada com o lojista). */}
            <p className={styles.cardPrice}>
              {formatPriceInCents(product.basePrice)} no cartão
            </p>
            {promotion && (
              <p className={styles.validUntil}>
                Válido até {promotion.validUntil}
              </p>
            )}
          </div>
          {/* O nome do botão já diz o que o toque faz (adicionar ou remover),
              por isso não usa aria-pressed: com ele o nome teria que ficar
              fixo, e o leitor de tela anunciaria "Remover..., pressionado". */}
          <button
            type="button"
            className={getCartButtonClassName(
              isInCart,
              isOnSale && !isCartButtonDisabled,
            )}
            disabled={isCartButtonDisabled}
            aria-label={
              isInCart
                ? `Remover ${product.name} do carrinho`
                : isCartButtonDisabled
                  ? `${product.name} esgotado`
                  : `Adicionar ${product.name} ao carrinho`
            }
            onClick={() => onToggleCart(product)}
          >
            {isInCart ? (
              <ShoppingCartMinus size={16} />
            ) : (
              <ShoppingCartPlus size={16} />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
