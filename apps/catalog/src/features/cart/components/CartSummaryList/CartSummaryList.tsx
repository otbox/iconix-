import { Minus, PackageX, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { getProductDetailsPath } from '../../../../routePaths.js';
import { ProductImage } from '../../../products/components/ProductImage/ProductImage.js';
import { formatPriceInCents } from '../../../products/formatPrice.js';
import type { CatalogProduct } from '../../../products/types.js';
import type { CartSummary } from '../../cartSummary.js';
import styles from './CartSummaryList.module.css';

type CartSummaryListProps = {
  summary: CartSummary;
  onRemoveProduct: (product: CatalogProduct) => void;
  onRemoveUnavailable: (productId: string) => void;
  onChangeQuantity: (product: CatalogProduct, quantity: number) => void;
};

// Resumo da página /carrinho. O Figma não tem essa tela: ela usa as peças do
// design system (foto, nome e preço como no card da vitrine), com o
// "Remover" na ponta direita do item. Os botões "Remover" têm data-remove-button para a página levar o foco ao próximo
// deles depois de uma remoção.
export function CartSummaryList({
  summary,
  onRemoveProduct,
  onRemoveUnavailable,
  onChangeQuantity,
}: CartSummaryListProps) {
  return (
    <>
      <ul className={styles.list}>
        {summary.lines.map((line) =>
          line.status === 'outOfStock' ? (
            <li
              key={line.product.id}
              className={`${styles.item} ${styles.outOfStock}`}
            >
              <ProductImage
                src={line.product.imageUrl}
                alt={line.product.name}
                className={styles.thumbnail}
              />
              <div className={styles.info}>
                <Link
                  to={getProductDetailsPath(line.product.id)}
                  className={styles.name}
                >
                  {line.product.name}
                </Link>
                <p className={styles.reference}>Ref: #{line.product.code}</p>
                {/* Sem preço nem quantidade: o item não entra no total. */}
                <p className={styles.outOfStockNotice}>
                  Esgotado: remova este item para fazer o pedido
                </p>
              </div>
              <button
                type="button"
                className={styles.removeButton}
                data-remove-button
                aria-label={`Remover ${line.product.name} do carrinho`}
                onClick={() => onRemoveProduct(line.product)}
              >
                <Trash2 size={16} />
                Remover
              </button>
            </li>
          ) : line.status === 'available' ? (
            <li key={line.product.id} className={styles.item}>
              <ProductImage
                src={line.product.imageUrl}
                alt={line.product.name}
                className={styles.thumbnail}
              />
              <div className={styles.info}>
                <Link
                  to={getProductDetailsPath(line.product.id)}
                  className={styles.name}
                >
                  {line.product.name}
                </Link>
                {/* A mesma referência da página do produto, para o cliente
                    citar o item ao falar com a loja. */}
                <p className={styles.reference}>Ref: #{line.product.code}</p>
                <p className={styles.price}>
                  {formatPriceInCents(line.subtotalInCents)}
                </p>
                {line.quantity > 1 && (
                  <p className={styles.unitPrice}>
                    {line.quantity} ×{' '}
                    {formatPriceInCents(line.product.cashPrice)}
                  </p>
                )}
                <QuantityStepper
                  productName={line.product.name}
                  quantity={line.quantity}
                  onChange={(quantity) =>
                    onChangeQuantity(line.product, quantity)
                  }
                />
              </div>
              <button
                type="button"
                className={styles.removeButton}
                data-remove-button
                aria-label={`Remover ${line.product.name} do carrinho`}
                onClick={() => onRemoveProduct(line.product)}
              >
                <Trash2 size={16} />
                Remover
              </button>
            </li>
          ) : (
            <li
              key={line.productId}
              className={`${styles.item} ${styles.unavailable}`}
            >
              <div className={`${styles.thumbnail} ${styles.unavailableIcon}`}>
                <PackageX size={32} />
              </div>
              <div className={styles.info}>
                <p>Um produto do seu carrinho saiu do catálogo</p>
              </div>
              <button
                type="button"
                className={styles.removeButton}
                data-remove-button
                aria-label="Remover do carrinho o produto que saiu do catálogo"
                onClick={() => onRemoveUnavailable(line.productId)}
              >
                <Trash2 size={16} />
                Remover
              </button>
            </li>
          ),
        )}
      </ul>

      <p className={styles.total}>
        <span>Total estimado</span>
        <strong className={styles.totalValue}>
          {formatPriceInCents(summary.totalInCents)}
        </strong>
      </p>
    </>
  );
}

type QuantityStepperProps = {
  productName: string;
  quantity: number;
  onChange: (quantity: number) => void;
};

// "− 2 +" do item, como a cápsula de quantidade do carrinho do Caixa no
// Figma. O "−" para em 1: para tirar o produto, o cliente usa o "Remover".
// Em 1 ele fica com aria-disabled (e não disabled) para não perder o foco de
// quem acabou de tocar nele.
function QuantityStepper({
  productName,
  quantity,
  onChange,
}: QuantityStepperProps) {
  const isAtMinimum = quantity <= 1;

  return (
    <div
      role="group"
      aria-label={`Quantidade de ${productName}`}
      className={styles.quantity}
    >
      <button
        type="button"
        className={styles.quantityButton}
        aria-label={`Diminuir quantidade de ${productName}`}
        aria-disabled={isAtMinimum}
        onClick={() => {
          if (!isAtMinimum) onChange(quantity - 1);
        }}
      >
        <Minus size={16} />
      </button>
      <span className={styles.quantityValue}>{quantity}</span>
      <button
        type="button"
        className={styles.quantityButton}
        aria-label={`Aumentar quantidade de ${productName}`}
        onClick={() => onChange(quantity + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

type CartSummarySkeletonProps = {
  itemCount: number;
};

// Usa as mesmas classes de texto da lista carregada (nome, referência,
// preço, quantidade, "Remover" e total), com faixas no lugar das palavras. Assim o esqueleto tem a mesma
// altura e o "Pedir", que fica logo abaixo, não pula quando a lista chega.
export function CartSummarySkeleton({ itemCount }: CartSummarySkeletonProps) {
  return (
    <>
      <p role="status" className="visually-hidden">
        Carregando carrinho…
      </p>
      <div className={styles.skeleton} aria-hidden="true">
        <ul className={styles.list}>
          {Array.from({ length: itemCount }, (_, index) => (
            <li key={index} className={styles.item}>
              <div className={`${styles.thumbnail} ${styles.skeletonBlock}`} />
              <div className={styles.info}>
                <p className={styles.name}>
                  <span className={styles.skeletonLine} />
                </p>
                <p className={styles.reference}>
                  <span className={`${styles.skeletonLine} ${styles.short}`} />
                </p>
                <p className={styles.price}>
                  <span className={`${styles.skeletonLine} ${styles.short}`} />
                </p>
                <div className={`${styles.quantity} ${styles.skeletonBlock}`}>
                  <span className={styles.quantityButton} />
                  <span className={styles.quantityValue} />
                  <span className={styles.quantityButton} />
                </div>
              </div>
              <span className={styles.removeButton}>
                <span className={styles.skeletonLine} />
              </span>
            </li>
          ))}
        </ul>
        <p className={styles.total}>
          <span className={`${styles.skeletonLine} ${styles.short}`} />
          <strong className={styles.totalValue}>
            <span className={styles.skeletonLine} />
          </strong>
        </p>
      </div>
    </>
  );
}
