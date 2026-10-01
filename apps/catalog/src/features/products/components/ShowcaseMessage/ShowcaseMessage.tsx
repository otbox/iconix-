import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './ShowcaseMessage.module.css';

type ShowcaseMessageProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  role?: 'alert';
  children?: ReactNode;
};

// Mensagem centralizada da vitrine para os estados vazio e de erro, no
// estilo da tela "Nenhum Produto Encontrado" do Figma.
export function ShowcaseMessage({
  icon: Icon,
  title,
  description,
  role,
  children,
}: ShowcaseMessageProps) {
  return (
    <div role={role} className={styles.message}>
      <Icon className={styles.icon} size={56} strokeWidth={1.5} />
      <p className={styles.title}>{title}</p>
      <p className={styles.description}>{description}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
