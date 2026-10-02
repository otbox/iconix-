import { House, LayoutGrid, ShoppingBag, User } from 'lucide-react';
import { NavLink } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import styles from './MainNavigation.module.css';

// `end: true` no Início faz o link só ficar ativo na rota exata "/";
// sem isso ele acenderia em todas as páginas.
const NAVIGATION_ITEMS = [
  { label: 'Início', to: ROUTE_PATHS.home, icon: House, end: true },
  { label: 'Categorias', to: ROUTE_PATHS.categories, icon: LayoutGrid },
  {
    label: 'Carrinho',
    to: ROUTE_PATHS.cart,
    icon: ShoppingBag,
    showsCartCount: true,
  },
  { label: 'Perfil', to: ROUTE_PATHS.profile, icon: User },
];

// Acima disso o selo mostra "9+", para caber sobre o ícone.
const MAX_BADGE_COUNT = 9;

type MainNavigationProps = {
  /** Quantos produtos diferentes há no carrinho (mostrado no selo). */
  cartItemCount: number;
  className?: string;
};

function getLinkClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}

function formatBadgeCount(count: number): string {
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
}

function describeItemCount(count: number): string {
  return count === 1 ? '1 item' : `${count} itens`;
}

// No celular vira a barra de abas fixa no rodapé (como no Figma); no
// computador fica em linha dentro do header.
export function MainNavigation({
  cartItemCount,
  className,
}: MainNavigationProps) {
  return (
    <nav
      aria-label="Navegação principal"
      className={
        className ? `${styles.navigation} ${className}` : styles.navigation
      }
    >
      <ul className={styles.list}>
        {NAVIGATION_ITEMS.map(
          ({ label, to, icon: Icon, end, showsCartCount }) => {
            const badgeCount = showsCartCount ? cartItemCount : 0;

            return (
              <li key={to}>
                <NavLink to={to} end={end} className={getLinkClassName}>
                  <span className={styles.icon}>
                    <Icon size={24} />
                    {/* O selo é só visual; o leitor de tela ouve o texto
                        oculto abaixo ("Carrinho, 3 itens"), sem o "9+". */}
                    {badgeCount > 0 && (
                      <span className={styles.badge} aria-hidden="true">
                        {formatBadgeCount(badgeCount)}
                      </span>
                    )}
                  </span>
                  {label}
                  {badgeCount > 0 && (
                    <span className="visually-hidden">
                      , {describeItemCount(badgeCount)}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          },
        )}
      </ul>
    </nav>
  );
}
