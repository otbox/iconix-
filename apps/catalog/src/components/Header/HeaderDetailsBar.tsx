import { User } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { BackToShowcaseLink } from '../../features/products/components/BackToShowcaseLink/BackToShowcaseLink.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { ShareButton } from '../ShareButton/ShareButton.js';
import styles from './Header.module.css';

type HeaderDetailsBarProps = {
  title: string;
};

// Barra das telas de detalhe do Figma ("← Vitrine | Detalhes do Produto |
// compartilhar | perfil"). Só aparece no celular; no computador fica o header
// normal.
export function HeaderDetailsBar({ title }: HeaderDetailsBarProps) {
  const { pathname } = useLocation();

  // A barra não conhece o produto: compartilha a página atual (sem a query,
  // como ?categoria=), com o título que a página colocou na aba.
  function getCurrentPageShareData() {
    return {
      title: document.title,
      url: `${window.location.origin}${pathname}`,
    };
  }

  return (
    <div className={styles.detailsBar}>
      <BackToShowcaseLink />
      {/* Não é um título de página (o h1 é o nome do produto): é só o rótulo
          da barra, como no protótipo. */}
      <p className={styles.detailsTitle}>{title}</p>
      <ShareButton
        label="Compartilhar produto"
        getShareData={getCurrentPageShareData}
      />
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
