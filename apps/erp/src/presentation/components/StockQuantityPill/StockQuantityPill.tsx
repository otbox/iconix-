import type { ReactNode } from 'react';
import styles from './StockQuantityPill.module.css';

// Cores da pílula pela situação do estoque, como nas colunas ESTOQUE
// (Produtos & Preços) e ESTOQUE ATUAL (Gestão & Estoque): cinza normal,
// vermelha abaixo do mínimo e amarela perto dele.
export type StockQuantityTone = 'normal' | 'critical' | 'attention';

type StockQuantityPillProps = {
  // A quantidade já formatada pela tela: "18 un." ou "04 un".
  children: ReactNode;
  tone?: StockQuantityTone;
  // Ponto antes da quantidade, como na tela de Produtos.
  dot?: boolean;
  // Legenda embaixo, como na tela de Estoque: "-16 un p/ mín", "Saudável".
  caption?: ReactNode;
};

// A cor nunca é a única pista: a tela também mostra o selo (Reposição,
// CRÍTICO) ou a legenda com a distância até o mínimo.
export function StockQuantityPill({
  children,
  tone = 'normal',
  dot = false,
  caption,
}: StockQuantityPillProps) {
  return (
    <span className={`${styles.root} ${styles[tone]}`}>
      <span className={styles.pill}>
        {dot && <span className={styles.dot} aria-hidden="true" />}
        {children}
      </span>
      {caption && <span className={styles.caption}>{caption}</span>}
    </span>
  );
}
