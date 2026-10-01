import { User } from 'lucide-react';
import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import { MainNavigation } from '../MainNavigation/MainNavigation.js';
import { SearchBar } from '../SearchBar/SearchBar.js';
import styles from './Header.module.css';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.content}>
        <Link to={ROUTE_PATHS.home} className={styles.brand}>
          Loja ES <span className={styles.storeTag}>Variedades</span>
        </Link>

        <Link
          to={ROUTE_PATHS.profile}
          className={styles.profileButton}
          aria-label="Abrir perfil"
        >
          <User size={20} />
        </Link>

        <div className={styles.search}>
          <SearchBar />
        </div>

        <MainNavigation className={styles.navigation} />
      </div>
    </header>
  );
}
