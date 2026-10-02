import { Outlet, ScrollRestoration, useMatches } from 'react-router';
import { CartProvider } from '../../features/cart/CartProvider.js';
import { getDetailsBarTitle } from '../../routeHandle.js';
import { Header } from '../Header/Header.js';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const detailsBarTitle = getDetailsBarTitle(
    useMatches().map(({ handle }) => handle),
  );
  // Com a barra de detalhe, o celular fica sem a barra de abas no rodapé, então
  // o conteúdo não precisa da folga embaixo.
  const mainClassName = detailsBarTitle
    ? `${styles.main} ${styles.withoutBottomNavigation}`
    : styles.main;

  // O carrinho fica acima de todas as páginas (e do header, onde está o
  // contador), então continua o mesmo ao navegar entre elas.
  return (
    <CartProvider>
      <div className={styles.layout}>
        <Header detailsBarTitle={detailsBarTitle} />
        <main className={mainClassName}>
          <Outlet />
        </main>
        {/* Cada página nova abre no topo; ao voltar, a vitrine reaparece na
            posição em que o cliente estava. */}
        <ScrollRestoration />
      </div>
    </CartProvider>
  );
}
