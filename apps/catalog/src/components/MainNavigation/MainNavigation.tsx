import { House, LayoutGrid, ShoppingBag, User } from 'lucide-react';
import { NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './MainNavigation.module.css';

// `end: true` no Início faz o link só ficar ativo na rota exata "/";
// sem isso ele acenderia em todas as páginas.
const NAVIGATION_ITEMS = [
  { label: 'Início', to: ROUTE_PATHS.home, icon: House, end: true },
  { label: 'Categorias', to: ROUTE_PATHS.categories, icon: LayoutGrid },
  { label: 'Carrinho', to: ROUTE_PATHS.cart, icon: ShoppingBag },
  { label: 'Perfil', to: ROUTE_PATHS.profile, icon: User },
];

type MainNavigationProps = {
  className?: string;
};

function getLinkClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}

// No celular vira a barra de abas fixa no rodapé (como no Figma); no
// computador fica em linha dentro do header.
export function MainNavigation({ className }: MainNavigationProps) {
  return (
    <nav
      aria-label="Navegação principal"
      className={
        className ? `${styles.navigation} ${className}` : styles.navigation
      }
    >
      <ul className={styles.list}>
        {NAVIGATION_ITEMS.map(({ label, to, icon: Icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end} className={getLinkClassName}>
              <Icon size={24} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
