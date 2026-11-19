import { Store } from 'lucide-react';
import { useStoreInfo } from '../../../store/hooks/useStoreInfo.js';
import styles from './LookingForMoreCard.module.css';

type LookingForMoreCardProps = {
  onShowAll: () => void;
};

// Card "Procurando mais?" da vitrine filtrada (Figma "Eletrônicos
// Filtrados"): ocupa a célula que sobra na grade quando o resultado tem um
// número ímpar de produtos. "Ver todas" tira o filtro.
export function LookingForMoreCard({ onShowAll }: LookingForMoreCardProps) {
  const newArrivalsNotice = useStoreInfo()?.newArrivalsNotice;

  return (
    <div className={styles.card}>
      <span className={styles.iconBox}>
        <Store size={18} />
      </span>
      <p className={styles.title}>Procurando mais?</p>
      {/* O aviso vem de GET /api/v1/store; sem ele (carregando, erro ou
          escondido pela loja) o card fica só com o título e o botão. */}
      {newArrivalsNotice && <p className={styles.text}>{newArrivalsNotice}</p>}
      <button type="button" className={styles.button} onClick={onShowAll}>
        Ver todas
      </button>
    </div>
  );
}
