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
  // "panel": painel branco de ponta a ponta da tela "Nenhum Produto
  // Encontrado" do Figma, usado nos estados da vitrine. "plain": só o
  // conteúdo, sobre o fundo da página (carrinho e página do produto).
  variant?: 'plain' | 'panel';
  className?: string;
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
  variant = 'plain',
  className,
  children,
}: ShowcaseMessageProps) {
  const isPanel = variant === 'panel';
  const content = (
    <>
      {/* No painel, 80px: o desenho do ícone (sem o respiro em volta) fica
          com os 72px de altura do Figma. */}
      <Icon
        className={styles.icon}
        size={isPanel ? 80 : 56}
        strokeWidth={1.5}
      />
      <TitleElement className={styles.title}>{title}</TitleElement>
      <p className={styles.description}>{description}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </>
  );

  if (!isPanel) {
    const messageClassName = className
      ? `${styles.message} ${className}`
      : styles.message;
    return (
      <div role={role} className={messageClassName}>
        {content}
      </div>
    );
  }

  // A faixa de ponta a ponta (full-bleed) não pode ter recuo lateral
  // próprio, então o conteúdo centralizado fica num elemento de dentro.
  const panelClassName = ['full-bleed', styles.panel, className]
    .filter(Boolean)
    .join(' ');
  return (
    <div role={role} className={panelClassName}>
      <div className={`${styles.message} ${styles.panelMessage}`}>
        {content}
      </div>
    </div>
  );
}
