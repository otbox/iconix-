import { BadgeCheck, Store } from 'lucide-react';
import { GoogleMapsIcon } from '../../../../components/GoogleMapsIcon/GoogleMapsIcon.js';
import { useStoreInfo } from '../../../store/hooks/useStoreInfo.js';
import { getMapsUrl } from '../../../store/mapsUrl.js';
import styles from './StoreBenefits.module.css';

// A garantia e o endereço de retirada vêm de GET /api/v1/store. Cada bloco
// só aparece com o dado dele: carregando, com erro ou escondido pela loja
// (null), some sem deixar texto de exemplo.

// Produto normal (tela do Relógio Simples): garantia e retirada lado a lado,
// dentro do card do produto.
export function StoreBenefitTiles() {
  const storeInfo = useStoreInfo();
  const warrantyTitle = storeInfo?.warrantyTitle;
  const pickupAddress = storeInfo?.pickupAddress;
  if (!warrantyTitle && !pickupAddress) return null;

  return (
    <ul className={styles.tiles}>
      {warrantyTitle && (
        <li className={styles.tile}>
          <span className={styles.tileIcon}>
            <BadgeCheck size={16} />
          </span>
          <span className={styles.tileText}>
            <span className={styles.tileTitle}>{warrantyTitle}</span>
            {storeInfo?.warrantyPeriod}
          </span>
        </li>
      )}
      {pickupAddress && (
        <li className={styles.tile}>
          <span className={styles.tileIcon}>
            <Store size={16} />
          </span>
          <span className={styles.tileText}>
            <span className={styles.tileTitle}>Retirada Local</span>
            <a
              className={styles.tileLink}
              href={getMapsUrl(pickupAddress)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver ${pickupAddress} no mapa (abre em nova aba)`}
            >
              <GoogleMapsIcon size={14} />
              {pickupAddress}
            </a>
          </span>
        </li>
      )}
    </ul>
  );
}

// Produto em promoção (tela da Caixinha de Som BT): card pequeno da
// garantia, sozinho no fim da página.
export function WarrantyCard() {
  const storeInfo = useStoreInfo();
  if (!storeInfo?.warrantyTitle) return null;

  return (
    <p className={styles.warrantyCard}>
      <BadgeCheck size={20} className={styles.warrantyIcon} />
      <span className={styles.tileText}>
        <span className={styles.warrantyTitle}>{storeInfo.warrantyTitle}</span>
        {storeInfo.warrantyPeriod && (
          <span className={styles.warrantyPeriod}>
            {storeInfo.warrantyPeriod}
          </span>
        )}
      </span>
    </p>
  );
}
