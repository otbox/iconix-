import type { ButtonHTMLAttributes } from 'react';
import { type ButtonVariant, getButtonClassName } from './buttonClassName.js';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClassName(variant, className)}
      {...buttonProps}
    />
  );
}
