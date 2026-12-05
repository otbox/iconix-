import { type ReactNode, useState } from 'react';
import type { Product } from '../../../domain/product/product.types.js';
import {
  formatBarcode,
  formatCode,
} from '../../../domain/product/productCodes.js';
import { ActionMenu } from '../../components/ActionMenu/ActionMenu.js';
import {
  describeBrand,
  formatAmount,
  formatCurrency,
} from './productFormat.js';
import type { ProductListItem } from './productListItem.js';
import styles from './ProductRow.module.css';
import { ProductFeaturedBadge } from './ProductFeaturedBadge.js';
import { ProductStatusBadge } from './ProductStatusBadge.js';
import { ProductStockPill } from './ProductStockPill.js';
import { PromotionPeriod } from './PromotionPeriod.js';

function Icon({ children }: { children: ReactNode }) {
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
      {children}
    </svg>
  );
}

function IconLabel() {
  return (
    <Icon>
      <path d="M3 6a2 2 0 0 1 2-2h10l6 8-6 8H5a2 2 0 0 1-2-2z" />
    </Icon>
  );
}

function IconMore() {
  return (
    <Icon>
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="19" r="1" />
    </Icon>
  );
}

function IconEdit() {
  return (
    <Icon>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </Icon>
  );
}

function IconTrash() {
  return (
    <Icon>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6M9 6V4h6v2" />
    </Icon>
  );
}

function IconImage() {
  return (
    <Icon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </Icon>
  );
}

// A foto é decorativa (o nome vem ao lado). Sem foto ou com o link
// quebrado, entra um ícone, para a coluna não ficar com um buraco.
function ProductThumb({ imageUrl }: { imageUrl: string }) {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) {
    return (
      <div className={styles.thumbPlaceholder}>
        <IconImage />
      </div>
    );
  }
  return (
    <img
      src={imageUrl}
      alt=""
      className={styles.thumb}
      onError={() => setFailed(true)}
    />
  );
}

export interface ProductRowProps {
  item: ProductListItem;
  selected: boolean;
  /** O produto lido pelo leitor de código de barras. */
  highlighted: boolean;
  rowRef: (row: HTMLTableRowElement | null) => void;
  onToggleSelected: (productId: string) => void;
  /** A linha ganhou (id) ou perdeu (null) o foco, para o Espaço marcá-la. */
  onRowFocusChange: (productId: string | null) => void;
  onPrintLabel: (item: ProductListItem) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product, trigger: HTMLElement) => void;
}

// Uma linha da tabela, com as colunas do Figma. A linha recebe foco (clique
// ou leitura do código de barras) para o Espaço marcá-la; fora isso, o Tab
// passa só pela caixa e pelos botões.
export function ProductRow({
  item,
  selected,
  highlighted,
  rowRef,
  onToggleSelected,
  onRowFocusChange,
  onPrintLabel,
  onEdit,
  onDelete,
}: ProductRowProps) {
  const { product, stock, badge } = item;
  // O preço "de" só vem enquanto a promoção vale (#243).
  const originalPixPrice = product.originalPixPrice ?? null;
  const brand = describeBrand(item);
  const rowTone =
    badge.kind === 'promotion'
      ? styles.promotion
      : badge.kind === 'restock'
        ? styles.restock
        : '';

  return (
    <tr
      ref={rowRef}
      tabIndex={-1}
      // O produto lido pelo leitor é o "atual" da lista também para o leitor
      // de tela, e não só pela cor.
      aria-current={highlighted ? 'true' : undefined}
      data-product-row={product.id}
      className={[styles.row, rowTone, highlighted ? styles.highlighted : '']
        .filter(Boolean)
        .join(' ')}
      onFocus={(e) =>
        e.target === e.currentTarget && onRowFocusChange(product.id)
      }
      onBlur={(e) => e.target === e.currentTarget && onRowFocusChange(null)}
    >
      <td className={styles.checkboxCell}>
        <input
          type="checkbox"
          className={styles.checkbox}
          aria-label={`Selecionar ${product.name}`}
          checked={selected}
          onChange={() => onToggleSelected(product.id)}
        />
      </td>

      <td>
        <div className={styles.productCell}>
          <ProductThumb key={product.imageUrl} imageUrl={product.imageUrl} />
          <div className={styles.productText}>
            <div className={styles.productName}>
              {product.name}
              {product.isFeatured && (
                <>
                  {' '}
                  <ProductFeaturedBadge />
                </>
              )}
            </div>
            {brand && <div className={styles.productBrand}>{brand}</div>}
          </div>
        </div>
      </td>

      <td>
        <div className={styles.code}>{formatCode(product.code)}</div>
        <div className={styles.barcode}>
          {product.barcode ? (
            formatBarcode(product.barcode)
          ) : (
            <>
              <span aria-hidden="true">{formatBarcode(null)}</span>
              <span className="visually-hidden">Sem EAN</span>
            </>
          )}
        </div>
      </td>

      <td>
        <span className={styles.category}>{product.category}</span>
      </td>

      <td className={styles.center}>
        {stock ? (
          <ProductStockPill item={item} />
        ) : (
          <>
            <span className={styles.missing} aria-hidden="true">
              —
            </span>
            <span className="visually-hidden">Estoque indisponível</span>
          </>
        )}
      </td>

      <td className={styles.end}>
        <span className={styles.currency}>R$</span>{' '}
        <span className={styles.cost}>{formatAmount(product.costPrice)}</span>
      </td>

      <td className={styles.end}>
        {originalPixPrice !== null && (
          <s className={styles.originalPrice}>
            <span className="visually-hidden">Preço anterior: </span>
            {formatCurrency(originalPixPrice)}
          </s>
        )}
        <span className={styles.saleCurrency}>R$</span>{' '}
        <span className={styles.salePrice}>
          {formatAmount(product.pixPrice)}
        </span>
      </td>

      <td className={styles.end}>
        <span className={styles.currency}>R$</span>{' '}
        <span className={styles.cost}>{formatAmount(product.basePrice)}</span>
      </td>

      <td className={styles.center}>
        <ProductStatusBadge badge={badge} />
        <PromotionPeriod item={item} />
      </td>

      <td>
        {/* O nome do produto no rótulo diz ao leitor de tela de qual linha
            é cada botão. */}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionBtn}
            title="Imprimir etiqueta"
            aria-label={`Imprimir etiqueta de ${product.name}`}
            onClick={() => onPrintLabel(item)}
          >
            <IconLabel />
          </button>
          {/* O "Histórico de preço" do Figma saiu (#282): o backend ainda
              não guarda os preços anteriores. Volta com a rota (#215). */}
          <ActionMenu
            menuLabel={`Ações de ${product.name}`}
            buttonLabel={`Mais ações para ${product.name}`}
            buttonTitle="Mais ações"
            buttonClassName={styles.actionBtn}
            align="end"
            items={[
              {
                id: 'edit',
                label: 'Editar',
                icon: <IconEdit />,
                onSelect: () => onEdit(product),
              },
              {
                id: 'delete',
                label: 'Excluir',
                tone: 'danger',
                icon: <IconTrash />,
                onSelect: (trigger) => onDelete(product, trigger),
              },
            ]}
          >
            <IconMore />
          </ActionMenu>
        </div>
      </td>
    </tr>
  );
}
