import { Link, NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './Header.module.css';

const NAVIGATION_LINKS = [
  { label: 'Início', to: ROUTE_PATHS.home },
  { label: 'Produtos', to: ROUTE_PATHS.products },
  { label: 'Cadastrar produto', to: ROUTE_PATHS.productRegistration },
];

function getNavLinkClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.navLink} ${styles.active}` : styles.navLink;
}

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.content}>
        <Link to={ROUTE_PATHS.home} className={styles.brand}>
          Iconix <span className={styles.appName}>ERP</span>
        </Link>

        <nav aria-label="Navegação principal" className={styles.nav}>
          <ul className={styles.navList}>
            {NAVIGATION_LINKS.map(({ label, to }) => (
              <li key={to}>
                {/* `end` faz o link só ficar ativo na rota exata, senão
                    "Produtos" também acenderia em /produtos/novo. */}
                <NavLink to={to} end className={getNavLinkClassName}>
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
