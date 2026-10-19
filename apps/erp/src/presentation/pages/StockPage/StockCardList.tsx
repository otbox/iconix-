import { formatCode } from '../../../domain/product/productCodes.js';
import { getDistanceToMinimum } from '../../../domain/stock/stockRules.js';
import { Badge } from '../../components/Badge/Badge.js';
import { StockQuantityPill } from '../../components/StockQuantityPill/StockQuantityPill.js';
import { StockActionButtons } from './StockActionButtons.js';
import styles from './StockCardList.module.css';
import { IconShelf } from './StockIcons.js';
import {
  formatStockQuantity,
  getLevelCaption,
  SITUATION_BADGES,
  SITUATION_LABELS,
  SITUATION_TONES,
} from './stockLabels.js';
import { StockProductPhoto } from './StockProductPhoto.js';
import type { StockRow, StockRowActions } from './stockRows.js';

type StockCardListProps = {
  rows: readonly StockRow[];
  actions: StockRowActions;
};

// No celular as 8 colunas não cabem (o Figma só tem a tela de computador):
// cada produto vira um cartão com o que importa no balcão (nome, código,
// estoque, situação e local) e os mesmos botões da linha da tabela, com a
// área de toque de 44px.
export function StockCardList({ rows, actions }: StockCardListProps) {
  return (
    <ul className={styles.list} aria-label="Estoque">
      {rows.map((row) => {
        const { product, stock, level, situation } = row;
        return (
          <li key={product.id} className={styles.card}>
            <StockProductPhoto
              key={product.imageUrl}
              imageUrl={product.imageUrl}
              className={styles.photo}
              placeholderClassName={styles.photoPlaceholder}
            />
            <div className={styles.info}>
              <h2 className={styles.name}>{product.name}</h2>
              <div className={styles.meta}>
                <span className={styles.code}>{formatCode(product.code)}</span>
                <Badge variant={SITUATION_BADGES[situation]}>
                  {SITUATION_LABELS[situation]}
                </Badge>
              </div>
              <div className={styles.location}>
                <span className={styles.locationIcon} aria-hidden="true">
                  <IconShelf size={14} />
                </span>
                <span>
                  {[stock.location ?? '—', stock.sublocation]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              </div>
            </div>
            <div className={styles.stock}>
              <StockQuantityPill
                tone={SITUATION_TONES[situation]}
                caption={getLevelCaption(
                  level,
                  getDistanceToMinimum(stock),
                  stock.unit,
                )}
              >
                {formatStockQuantity(stock.currentStock, stock.unit)}
              </StockQuantityPill>
            </div>
            <StockActionButtons
              row={row}
              actions={actions}
              className={styles.actions}
              buttonClassName={styles.actionButton}
            />
          </li>
        );
      })}
    </ul>
  );
}
