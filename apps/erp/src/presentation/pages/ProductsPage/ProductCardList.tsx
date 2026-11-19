import { useState } from 'react';
import type { Product } from '../../../domain/product/product.types.js';
import { formatCode } from '../../../domain/product/productCodes.js';
import styles from './ProductCardList.module.css';
import type { ProductListItem } from './productListItem.js';
import { ProductFeaturedBadge } from './ProductFeaturedBadge.js';
import { ProductStatusBadge } from './ProductStatusBadge.js';
import { ProductStockPill } from './ProductStockPill.js';
import { PromotionPeriod } from './PromotionPeriod.js';

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function IconEdit() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6M9 6V4h6v2" />
    </svg>
  );
}

function IconImage() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

// A foto é decorativa (o nome vem logo ao lado). Sem foto ou com o link
// quebrado, entra o mesmo ícone da tabela, para o cartão não ficar com um
// buraco.
function ProductPhoto({ imageUrl }: { imageUrl: string }) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div className={styles.photoPlaceholder} aria-hidden="true">
        <IconImage />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt=""
      className={styles.photo}
      onError={() => setFailed(true)}
    />
  );
}

interface ProductCardProps {
  item: ProductListItem;
  onEdit: (product: Product) => void;
  onDelete: (product: Product, trigger: HTMLElement) => void;
}

// Os botões levam o nome do produto no nome acessível: numa lista de
// cartões, "Excluir" sozinho não diz qual produto sai. Da tabela, o cartão
// traz também o código, a pílula de estoque e o preço "de" da promoção.
function ProductCard({ item, onEdit, onDelete }: ProductCardProps) {
  const { product, badge } = item;
  // O preço "de" só vem enquanto a promoção vale (#243).
  const originalPixPrice = product.originalPixPrice ?? null;
  // No celular, o selo só aparece na promoção (vigente ou agendada): os
  // outros já estão nas etiquetas do cartão.
  const showPromotion =
    badge.kind === 'promotion' || item.scheduledPromotion !== null;
  return (
    <li className={styles.card}>
      <ProductPhoto key={product.imageUrl} imageUrl={product.imageUrl} />

      <div className={styles.info}>
        <h2 className={styles.name}>{product.name}</h2>
        <div className={styles.tags}>
          <span className={styles.code}>{formatCode(product.code)}</span>
          <span className={styles.category}>{product.category}</span>
          <ProductStockPill item={item} />
          {product.isFeatured && <ProductFeaturedBadge />}
          {badge.kind === 'promotion' && <ProductStatusBadge badge={badge} />}
        </div>
        {showPromotion && <PromotionPeriod item={item} />}
        <div className={styles.priceRow}>
          {originalPixPrice !== null && (
            <s className={styles.originalPrice}>
              <span className="visually-hidden">Preço anterior: </span>
              {priceFormatter.format(originalPixPrice / 100)}
            </s>
          )}
          <span className={styles.price}>
            {priceFormatter.format(product.pixPrice / 100)}
          </span>
          <span className={styles.cardPrice}>
            {priceFormatter.format(product.basePrice / 100)} no cartão
          </span>
          <span
            className={`${styles.catalogBadge} ${product.isActiveInCatalog ? styles.inCatalog : styles.outOfCatalog}`}
          >
            {product.isActiveInCatalog ? 'No catálogo' : 'Fora do catálogo'}
          </span>
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.actionBtn}
          aria-label={`Editar ${product.name}`}
          onClick={() => onEdit(product)}
        >
          <IconEdit />
          Editar
        </button>
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.danger}`}
          aria-label={`Excluir ${product.name}`}
          onClick={(e) => onDelete(product, e.currentTarget)}
        >
          <IconTrash />
          Excluir
        </button>
      </div>
    </li>
  );
}

interface ProductCardListProps {
  items: ProductListItem[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product, trigger: HTMLElement) => void;
}

// No celular a tabela de 9 colunas não cabe: cada produto vira um cartão com
// o que importa na loja (foto, nome, código, categoria, estoque, preço e se está
// no catálogo) e os mesmos botões de editar e excluir do menu ⋮ da tabela.
export function ProductCardList({
  items,
  onEdit,
  onDelete,
}: ProductCardListProps) {
  return (
    <ul className={styles.list} aria-label="Produtos">
      {items.map((item) => (
        <ProductCard
          key={item.product.id}
          item={item}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
