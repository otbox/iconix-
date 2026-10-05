import type { ReactNode } from 'react';
import styles from './Badge.module.css';

// Selos das telas do Figma, pelo que significam:
// - Produtos & Preços: active ("Ativo"), bestSeller ("Mais Vendido"),
//   promotion ("Promoção -17%"), restock ("Reposição", "Atenção") e
//   highlight ("Ativas", no card de promoções);
// - Gestão & Estoque: critical ("CRÍTICO"), normal ("NORMAL"), attention
//   ("ATENÇÃO") e muted ("Hoje");
// - painel Nova Entrada: goal ("Meta Ideal Atingida");
// - tags de estoque do painel de componentes, com ponto: inStock,
//   lowStock e outOfStock.
export type BadgeVariant =
  | 'active'
  | 'muted'
  | 'bestSeller'
  | 'promotion'
  | 'restock'
  | 'highlight'
  | 'critical'
  | 'normal'
  | 'attention'
  | 'goal'
  | 'inStock'
  | 'lowStock'
  | 'outOfStock';

// As tags de estoque têm o ponto da cor do texto, como no Figma.
const VARIANTS_WITH_DOT: ReadonlySet<BadgeVariant> = new Set([
  'inStock',
  'lowStock',
  'outOfStock',
]);

type BadgeProps = {
  variant: BadgeVariant;
  // Ícone antes do texto (☆ de "Mais Vendido", ⚠ de "Reposição"); decorativo.
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Badge({ variant, icon, children, className }: BadgeProps) {
  const classNames = [
    styles.badge,
    styles[variant],
    VARIANTS_WITH_DOT.has(variant) ? styles.withDot : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classNames}>
      {icon && (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}
