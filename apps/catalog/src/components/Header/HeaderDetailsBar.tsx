import { User } from 'lucide-react';
import { Link } from 'react-router';
import { BackToShowcaseLink } from '../../features/products/components/BackToShowcaseLink/BackToShowcaseLink.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './Header.module.css';

type HeaderDetailsBarProps = {
  title: string;
};

// Barra das telas de detalhe do Figma ("← Vitrine | Detalhes do Produto |
// perfil"). Só aparece no celular; no computador fica o header normal.
export function HeaderDetailsBar({ title }: HeaderDetailsBarProps) {
  return (
    <div className={styles.detailsBar}>
      <BackToShowcaseLink />
      {/* Não é um título de página (o h1 é o nome do produto): é só o rótulo
          da barra, como no protótipo. */}
      <p className={styles.detailsTitle}>{title}</p>
      <Link
        to={ROUTE_PATHS.profile}
        className={`${styles.profileButton} ${styles.detailsProfileButton}`}
        aria-label="Abrir perfil"
      >
        <User size={20} />
      </Link>
    </div>
  );
}
