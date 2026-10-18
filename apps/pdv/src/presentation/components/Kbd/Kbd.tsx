import type { ReactNode } from 'react';
import styles from './Kbd.module.css';

type KbdProps = {
  children: ReactNode;
  /** "light" é o chip branco do botão amarelo ("ENTER" em Nova Venda). */
  tone?: 'default' | 'light';
};

/** Chip de tecla de atalho ("F2", "ESC"), como no Figma. */
export function Kbd({ children, tone = 'default' }: KbdProps) {
  return (
    <kbd
      className={`${styles.kbd}${tone === 'light' ? ` ${styles.light}` : ''}`}
    >
      {children}
    </kbd>
  );
}
