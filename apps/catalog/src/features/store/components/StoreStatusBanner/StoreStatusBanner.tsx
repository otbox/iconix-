import { Store } from 'lucide-react';
import { STORE_INFO } from '../../storeInfo.js';
import styles from './StoreStatusBanner.module.css';

type StoreStatusBannerProps = {
  className?: string;
};

// Faixa amarela da vitrine sem filtro (Figma "Catálogo de Produtos"), de
// ponta a ponta (classe global full-bleed). Quem usa decide onde ela cola.
export function StoreStatusBanner({ className }: StoreStatusBannerProps) {
  // Dado provisório: status, área de entrega e horário vêm de STORE_INFO,
  // fixos até existir um endpoint da loja. Por isso a faixa não muda quando
  // a loja fecha.
  const status = STORE_INFO.isOpen ? 'Loja Aberta' : 'Loja Fechada';
  const bannerClassName = ['full-bleed', styles.banner, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={bannerClassName}>
      <p className={styles.status}>
        <Store className={styles.icon} size={16} />
        <span>
          {status} {/* O leitor de tela leria o ponto como "marcador". */}
          <span aria-hidden="true">•</span> Entrega expressa na{' '}
          {STORE_INFO.deliveryArea}
        </span>
      </p>
      <p>Hoje até {STORE_INFO.todayClosingTime}</p>
    </div>
  );
}
