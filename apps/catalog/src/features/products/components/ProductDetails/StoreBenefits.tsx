import { BadgeCheck, Store } from 'lucide-react';
import { STORE_INFO } from '../../../store/storeInfo.js';
import styles from './StoreBenefits.module.css';

// Dado provisório (este arquivo todo): garantia e locais de retirada vêm de
// storeInfo.ts até existir o endpoint da loja.

// Produto normal (tela do Relógio Simples): garantia e retirada lado a lado,
// dentro do card do produto.
export function StoreBenefitTiles() {
  return (
    <ul className={styles.tiles}>
      <li className={styles.tile}>
        <span className={styles.tileIcon}>
          <BadgeCheck size={16} />
        </span>
        <span className={styles.tileText}>
          <span className={styles.tileTitle}>{STORE_INFO.warranty.title}</span>
          {STORE_INFO.warranty.period} oficial
        </span>
      </li>
      <li className={styles.tile}>
        <span className={styles.tileIcon}>
          <Store size={16} />
        </span>
        <span className={styles.tileText}>
          <span className={styles.tileTitle}>Retirada Local</span>
          {STORE_INFO.pickupLocations}
        </span>
      </li>
    </ul>
  );
}

// Produto em promoção (tela da Caixinha de Som BT): card pequeno da
// garantia, sozinho no fim da página.
export function WarrantyCard() {
  return (
    <p className={styles.warrantyCard}>
      <BadgeCheck size={20} className={styles.warrantyIcon} />
      <span className={styles.tileText}>
        <span className={styles.warrantyTitle}>
          {STORE_INFO.warranty.title}
        </span>
        <span className={styles.warrantyPeriod}>
          {STORE_INFO.warranty.period} balcão
        </span>
      </span>
    </p>
  );
}
