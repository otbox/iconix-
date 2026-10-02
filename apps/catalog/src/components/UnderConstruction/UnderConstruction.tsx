import { Construction } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './UnderConstruction.module.css';

type UnderConstructionProps = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function UnderConstruction({
  title,
  description,
  children,
}: UnderConstructionProps) {
  return (
    <section className={styles.container}>
      <Construction className={styles.icon} size={48} />
      <h1>{title}</h1>
      <p className={styles.description}>{description}</p>
      {children}
    </section>
  );
}
