import type { ButtonHTMLAttributes, Ref } from 'react';
import styles from './Button.module.css';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * primary: amarelo da marca (ação principal, ex.: "Nova Venda").
   * tonal: cinza #eeeeee (ex.: "Imprimir Não-Fiscal").
   * subtle: cinza #f3f3f3 (ex.: "Ver Cupom").
   */
  variant?: 'primary' | 'tonal' | 'subtle';
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = 'tonal',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[variant]}${className ? ` ${className}` : ''}`}
      {...props}
    />
  );
}
