import { describePromotionPeriod } from './productListItem.js';
import type { ProductListItem } from './productListItem.js';
import styles from './PromotionPeriod.module.css';

// O período da promoção, embaixo do selo (#244). Sem promoção, ou com ela
// encerrada, não mostra nada.
export function PromotionPeriod({ item }: { item: ProductListItem }) {
  const text = describePromotionPeriod(item);
  if (!text) return null;
  return (
    <span
      className={`${styles.period}${item.scheduledPromotion ? ` ${styles.scheduled}` : ''}`}
    >
      {text}
    </span>
  );
}
