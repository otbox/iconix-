import { BadgeCheck } from 'lucide-react';
import { useId } from 'react';
import { useStoreInfo } from '../../hooks/useStoreInfo.js';
import styles from './WarrantyCard.module.css';

type WarrantyCardProps = {
  className?: string;
};

// Card "Garantia Loja ES" do fim da vitrine sem filtro (Figma "Catálogo de
// Produtos"). É uma informação da loja ao lado da lista de produtos, por
// isso um <aside> com título próprio. Título e texto vêm de GET
// /api/v1/store; sem eles (carregando, erro ou garantia escondida pela loja)
// o card não aparece.
export function WarrantyCard({ className }: WarrantyCardProps) {
  const titleId = useId();
  const storeInfo = useStoreInfo();
  if (!storeInfo?.warrantyTitle) return null;

  const cardClassName = className ? `${styles.card} ${className}` : styles.card;

  return (
    <aside aria-labelledby={titleId} className={cardClassName}>
      <span className={styles.iconBox}>
        <BadgeCheck size={22} />
      </span>
      <div>
        <h2 id={titleId} className={styles.title}>
          {storeInfo.warrantyTitle}
        </h2>
        {storeInfo.warrantyExchangePolicy && (
          <p className={styles.text}>{storeInfo.warrantyExchangePolicy}</p>
        )}
      </div>
    </aside>
  );
}
