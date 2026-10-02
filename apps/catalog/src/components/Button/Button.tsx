import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

// Variantes do painel "Buttons" do Figma: primária (amarela), secundária
// (grafite) e com contorno.
type ButtonVariant = 'primary' | 'secondary' | 'outline';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...buttonProps
}: ButtonProps) {
  const variantClassName = `${styles.button} ${styles[variant]}`;

  return (
    <button
      type={type}
      className={
        className ? `${variantClassName} ${className}` : variantClassName
      }
      {...buttonProps}
    />
  );
}
