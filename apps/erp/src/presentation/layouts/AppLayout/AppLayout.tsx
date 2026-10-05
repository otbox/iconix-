import { Outlet } from 'react-router';
import { Navbar } from '../../components/Navbar/Navbar.js';
import { Sidebar } from '../../components/Sidebar/Sidebar.js';
import styles from './AppLayout.module.css';

export function AppLayout() {
  return (
    <div className={styles.root}>
      <Sidebar />
      <div className={styles.content}>
        <Navbar />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
