import { Badge } from '../../components/Badge/Badge.js';
import styles from './ProductFeaturedBadge.module.css';

// Selo "Destaque" ao lado do nome, na tabela e nos cartões: o produto está
// em "Destaques da Semana" no catálogo. Fica separado do selo da coluna
// Status, que mostra um só por linha.
export function ProductFeaturedBadge() {
  return (
    <Badge variant="highlight" className={styles.badge}>
      Destaque
    </Badge>
  );
}
