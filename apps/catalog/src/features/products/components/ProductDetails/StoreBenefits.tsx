import { BadgeCheck, Store } from 'lucide-react';
import { GoogleMapsIcon } from '../../../../components/GoogleMapsIcon/GoogleMapsIcon.js';
import { getMapsUrl, STORE_INFO } from '../../../store/storeInfo.js';
import styles from './StoreBenefits.module.css';

// Dado provisório (este arquivo todo): a garantia vem de storeInfo.ts até existir o
// endpoint da loja; o endereço de retirada vem do .env e leva ao Google Maps.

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
          {STORE_INFO.warranty.period}
        </span>
      </li>
      <li className={styles.tile}>
        <span className={styles.tileIcon}>
          <Store size={16} />
        </span>
        <span className={styles.tileText}>
          <span className={styles.tileTitle}>Retirada Local</span>
          <a
            className={styles.tileLink}
            href={getMapsUrl(STORE_INFO.pickupAddress)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Ver ${STORE_INFO.pickupAddress} no mapa (abre em nova aba)`}
          >
            <GoogleMapsIcon size={14} />
            {STORE_INFO.pickupAddress}
          </a>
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
          {STORE_INFO.warranty.period}
        </span>
      </span>
    </p>
  );
}
