import { Store } from 'lucide-react';
import { useStoreInfo } from '../../hooks/useStoreInfo.js';
import { formatHour } from '../../storeHours.js';
import styles from './StoreStatusBanner.module.css';

type StoreStatusBannerProps = {
  className?: string;
};

// Faixa amarela da vitrine sem filtro (Figma "Catálogo de Produtos"), de
// ponta a ponta (classe global full-bleed). Quem usa decide onde ela cola.
// "Loja Aberta" e o fechamento de hoje vêm de GET /api/v1/store, calculados
// no relógio da loja; enquanto carregam, ou se a leitura falhar, a faixa não
// aparece (nada de "Loja Aberta" inventado).
export function StoreStatusBanner({ className }: StoreStatusBannerProps) {
  const storeInfo = useStoreInfo();
  if (!storeInfo) return null;

  const { isOpen, todayClosesAt } = storeInfo;
  const bannerClassName = ['full-bleed', styles.banner, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={bannerClassName}>
      <p className={styles.status}>
        <Store className={styles.icon} size={16} />
        <span>{isOpen ? 'Loja Aberta' : 'Loja Fechada'}</span>
      </p>
      {isOpen && todayClosesAt && <p>Hoje até {formatHour(todayClosesAt)}</p>}
    </div>
  );
}
