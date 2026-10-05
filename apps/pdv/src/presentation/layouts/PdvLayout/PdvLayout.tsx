import type { ReactNode } from 'react';
import styles from './PdvLayout.module.css';

type PdvLayoutProps = {
  sidebar: ReactNode;
  topbar: ReactNode;
  children: ReactNode;
};

/** Moldura do Figma: menu lateral fixo, topo e a área de conteúdo. */
export function PdvLayout({ sidebar, topbar, children }: PdvLayoutProps) {
  return (
    <div className={styles.root}>
      {sidebar}
      <div className={styles.content}>
        {topbar}
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
