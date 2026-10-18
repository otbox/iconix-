import { Store } from 'lucide-react';
import { STORE_INFO } from '../../../store/storeInfo.js';
import styles from './LookingForMoreCard.module.css';

type LookingForMoreCardProps = {
  onShowAll: () => void;
};

// Card "Procurando mais?" da vitrine filtrada (Figma "Eletrônicos
// Filtrados"): ocupa a célula que sobra na grade quando o resultado tem um
// número ímpar de produtos. "Ver todas" tira o filtro.
export function LookingForMoreCard({ onShowAll }: LookingForMoreCardProps) {
  return (
    <div className={styles.card}>
      <span className={styles.iconBox}>
        <Store size={18} />
      </span>
      <p className={styles.title}>Procurando mais?</p>
      {/* Dado provisório: o aviso vem de STORE_INFO até existir um endpoint
          da loja. */}
      <p className={styles.text}>{STORE_INFO.newArrivalsNotice}</p>
      <button type="button" className={styles.button} onClick={onShowAll}>
        Ver todas
      </button>
    </div>
  );
}
