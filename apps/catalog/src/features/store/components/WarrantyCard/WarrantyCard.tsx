import { BadgeCheck } from 'lucide-react';
import { useId } from 'react';
import { STORE_INFO } from '../../storeInfo.js';
import styles from './WarrantyCard.module.css';

type WarrantyCardProps = {
  className?: string;
};

// Card "Garantia Loja ES" do fim da vitrine sem filtro (Figma "Catálogo de
// Produtos"). É uma informação da loja ao lado da lista de produtos, por
// isso um <aside> com título próprio.
export function WarrantyCard({ className }: WarrantyCardProps) {
  const titleId = useId();
  const cardClassName = className ? `${styles.card} ${className}` : styles.card;

  return (
    <aside aria-labelledby={titleId} className={cardClassName}>
      <span className={styles.iconBox}>
        <BadgeCheck size={22} />
      </span>
      <div>
        {/* Dado provisório: título e texto vêm de STORE_INFO até existir um
            endpoint da loja. */}
        <h2 id={titleId} className={styles.title}>
          {STORE_INFO.warranty.title}
        </h2>
        <p className={styles.text}>{STORE_INFO.warranty.exchangePolicy}</p>
      </div>
    </aside>
  );
}
