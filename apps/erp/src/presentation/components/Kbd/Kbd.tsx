import type { ReactNode } from 'react';
import styles from './Kbd.module.css';

// Tons dos chips de tecla nas telas do Figma:
// - accent: tecla em oliva, como "F2 Catálogo" no topo e a barra de atalhos
//   do Estoque;
// - neutral: tecla em cinza escuro, como o "F2" da busca e o "F7" dos botões
//   com contorno;
// - subtle: fundo mais escuro, como "ATALHOS RÁPIDOS" do menu lateral;
// - onPrimary: dentro do botão amarelo, como o "F6" de "Nova Entrada".
export type KbdTone = 'accent' | 'neutral' | 'subtle' | 'onPrimary';

type KbdProps = {
  // A tecla como aparece na tela: "F2", "ESC", "Espaço".
  children: string;
  // Com rótulo, vira um chip só com a tecla e a ação: "F2 Catálogo".
  label?: ReactNode;
  tone?: KbdTone;
  // Fonte monoespaçada, como "[F2] Busca" na barra de Produtos.
  mono?: boolean;
  className?: string;
};

export function Kbd({
  children,
  label,
  tone = 'neutral',
  mono = false,
  className,
}: KbdProps) {
  const classNames = [
    styles.kbd,
    styles[tone],
    mono ? styles.mono : '',
    label ? styles.withLabel : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!label) return <kbd className={classNames}>{children}</kbd>;

  // O espaço entre a tecla e a ação não aparece (o chip é flex), mas faz o
  // leitor de tela ler "F2 Catálogo", e não "F2Catálogo".
  return (
    <span className={classNames}>
      <kbd className={styles.key}>{children}</kbd>{' '}
      <span className={styles.label}>{label}</span>
    </span>
  );
}
