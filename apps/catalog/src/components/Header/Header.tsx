import { Link, NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './Header.module.css';

// `end: true` faz o link só ficar ativo na rota exata. "Produtos" fica sem
// `end` de propósito, para continuar ativo na página de detalhe do produto.
const NAVIGATION_LINKS = [
  { label: 'Início', to: ROUTE_PATHS.home, end: true },
  { label: 'Produtos', to: ROUTE_PATHS.products, end: false },
];

function getNavLinkClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.navLink} ${styles.active}` : styles.navLink;
}

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.content}>
        <Link to={ROUTE_PATHS.home} className={styles.brand}>
          Iconix <span className={styles.appName}>Catálogo</span>
        </Link>

        <nav aria-label="Navegação principal" className={styles.nav}>
          <ul className={styles.navList}>
            {NAVIGATION_LINKS.map(({ label, to, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={getNavLinkClassName}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
