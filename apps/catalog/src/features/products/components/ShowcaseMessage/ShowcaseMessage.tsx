import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './ShowcaseMessage.module.css';

type ShowcaseMessageProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  role?: 'alert';
  // Na vitrine a mensagem é parte da página (parágrafo); na página do
  // produto ela é o próprio assunto da página, então vira o h1.
  titleElement?: 'p' | 'h1';
  children?: ReactNode;
};

// Mensagem centralizada para os estados vazio e de erro, no estilo da tela
// "Nenhum Produto Encontrado" do Figma.
export function ShowcaseMessage({
  icon: Icon,
  title,
  description,
  role,
  titleElement: TitleElement = 'p',
  children,
}: ShowcaseMessageProps) {
  return (
    <div role={role} className={styles.message}>
      <Icon className={styles.icon} size={56} strokeWidth={1.5} />
      <TitleElement className={styles.title}>{title}</TitleElement>
      <p className={styles.description}>{description}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
