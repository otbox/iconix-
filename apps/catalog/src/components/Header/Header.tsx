import { User } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../../features/cart/useCart.js';
import { useCatalogFilters } from '../../features/products/hooks/useCatalogFilters.js';
import { ROUTE_PATHS } from '../../routePaths.js';
import { MainNavigation } from '../MainNavigation/MainNavigation.js';
import { SearchBar } from '../SearchBar/SearchBar.js';
import styles from './Header.module.css';
import { HeaderDetailsBar } from './HeaderDetailsBar.js';

type HeaderProps = {
  /** Quando definido, o celular mostra a barra de detalhe do Figma no lugar
      do header da vitrine (ver routeHandle.ts). */
  detailsBarTitle?: string;
};

export function Header({ detailsBarTitle }: HeaderProps) {
  const { searchTerm, search } = useCatalogFilters();
  const { items: cartItems } = useCart();
  const contentClassName = detailsBarTitle
    ? `${styles.content} ${styles.desktopOnly}`
    : styles.content;

  return (
    <header className={styles.header}>
      {detailsBarTitle && <HeaderDetailsBar title={detailsBarTitle} />}
      <div className={contentClassName}>
        <Link to={ROUTE_PATHS.home} className={styles.brand}>
          Loja ES <span className={styles.storeTag}>Variedades</span>
        </Link>

        <Link
          to={ROUTE_PATHS.profile}
          className={styles.profileButton}
          aria-label="Abrir perfil"
        >
          <User size={16} />
        </Link>

        <div className={styles.search}>
          <SearchBar searchTerm={searchTerm} onSearch={search} />
        </div>

        <MainNavigation
          className={styles.navigation}
          cartItemCount={cartItems.length}
        />
      </div>
    </header>
  );
}
