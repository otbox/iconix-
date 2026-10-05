import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Kbd } from '../Kbd/Kbd.js';
import styles from './Button.module.css';
import { type ButtonVariant, getButtonClassName } from './buttonClassName.js';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  // Ícone à esquerda do texto; é decorativo, o nome vem do texto.
  icon?: ReactNode;
  // Tecla de atalho mostrada no chip do botão ("F6"). Quem liga a tecla é a
  // página, com useShortcuts; o botão só a anuncia (aria-keyshortcuts).
  shortcut?: string;
};

export function Button({
  variant = 'primary',
  icon,
  shortcut,
  type = 'button',
  className,
  children,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClassName(variant, className)}
      aria-keyshortcuts={shortcut}
      {...buttonProps}
    >
      {icon && (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
      {/* O leitor de tela já ouve o atalho pelo aria-keyshortcuts; o chip
          repetiria a tecla no nome do botão. */}
      {shortcut && (
        <span className={styles.shortcut} aria-hidden="true">
          <Kbd tone={variant === 'primary' ? 'onPrimary' : 'neutral'}>
            {shortcut}
          </Kbd>
        </span>
      )}
    </button>
  );
}
