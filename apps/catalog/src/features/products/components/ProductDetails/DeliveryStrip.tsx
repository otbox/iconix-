import { Store, Truck } from 'lucide-react';
import { STORE_INFO } from '../../../store/storeInfo.js';
import styles from './DeliveryStrip.module.css';

type DeliveryStripProps = {
  /**
   * "pill": pílula recuada, 12px abaixo do header (produto normal, tela do
   * Relógio Simples). "band": faixa de ponta a ponta colada no header
   * (produto em promoção, tela da Caixinha de Som BT).
   */
  variant: 'pill' | 'band';
};

// Faixa amarela de entrega no topo da página do produto.
export function DeliveryStrip({ variant }: DeliveryStripProps) {
  // Dado provisório: área de entrega e prazo de retirada vêm de storeInfo.ts.
  // "Hoje" e "Disponível" são fixos: o produto sem estoque ganha a faixa
  // dele na #129, como o selo "Em Estoque" (ver ProductDetails).
  if (variant === 'pill') {
    return (
      <p className={`${styles.strip} ${styles.pill}`}>
        <span className={styles.message}>
          <Truck size={16} className={styles.icon} />
          Pronta Entrega na {STORE_INFO.deliveryArea}
        </span>
        <span className={styles.highlight}>Hoje</span>
      </p>
    );
  }

  return (
    <p className={`${styles.strip} ${styles.band} full-bleed`}>
      <span className={styles.message}>
        <Store size={16} className={styles.icon} />
        Pronta entrega na Loja ES • Retirada em até {STORE_INFO.pickupTime}
      </span>
      <span>Disponível</span>
    </p>
  );
}
