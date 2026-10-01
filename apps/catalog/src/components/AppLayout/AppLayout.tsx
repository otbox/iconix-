import { Outlet, ScrollRestoration } from 'react-router';
import { Header } from '../Header/Header.js';
import styles from './AppLayout.module.css';

export function AppLayout() {
  return (
    <div className={styles.layout}>
      <Header />
      <main className={styles.main}>
        <Outlet />
      </main>
      {/* Cada página nova abre no topo; ao voltar, a vitrine reaparece na
          posição em que o cliente estava. */}
      <ScrollRestoration />
    </div>
  );
}
