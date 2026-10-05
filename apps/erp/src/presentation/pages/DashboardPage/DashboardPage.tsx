import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import styles from './DashboardPage.module.css';

function IconBox() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    </svg>
  );
}

export function DashboardPage() {
  return (
    <div className={styles.page}>
      <div className={styles.welcome}>
        <h1 className={styles.welcomeTitle}>Bem-vindo ao Iconix ERP</h1>
        <p className={styles.welcomeSub}>
          Gerencie seu negócio em um único lugar.
        </p>
      </div>

      <div className={styles.statsGrid}>
        <div className={`${styles.statCard} ${styles.highlight}`}>
          <div className={styles.statHeader}>
            <span className={styles.statLabel}>Produtos</span>
            <div className={styles.statIcon}>
              <IconBox />
            </div>
          </div>
          <span className={styles.statValue}>—</span>
          <span className={styles.statDesc}>Total no catálogo</span>
        </div>
      </div>

      <div className={styles.quickActions}>
        <span className={styles.sectionTitle}>Ações rápidas</span>
        <div className={styles.actionsList}>
          <Link to={ROUTE_PATHS.products} className={styles.actionCard}>
            <div className={styles.actionIcon}>
              <IconBox />
            </div>
            Ver produtos
          </Link>
        </div>
      </div>
    </div>
  );
}
