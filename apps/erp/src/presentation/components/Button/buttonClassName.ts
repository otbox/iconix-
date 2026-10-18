import styles from './Button.module.css';

// Variantes das telas desktop do Figma: primária (amarela, "Novo Produto"),
// com contorno (branca, "Reajuste em Lote") e tonal (cinza, "Ajuste").
export type ButtonVariant = 'primary' | 'outline' | 'tonal';

// Separado do componente para que links (<Link>) também possam ter a cara
// de botão, sem virar um <button> que não navega.
export function getButtonClassName(
  variant: ButtonVariant,
  className?: string,
): string {
  const variantClassName = `${styles.button} ${styles[variant]}`;
  return className ? `${variantClassName} ${className}` : variantClassName;
}
