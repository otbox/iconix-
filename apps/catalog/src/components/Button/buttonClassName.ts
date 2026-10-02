import styles from './Button.module.css';

// Variantes do painel "Buttons" do Figma: primária (amarela), secundária
// (grafite) e com contorno; mais a cinza (tonal) da tela "Nenhum Produto
// Encontrado" ("Ver todas as categorias").
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'tonal';

// Separado do componente para que links (<Link>) também possam ter a cara
// de botão, sem virar um <button> que não navega.
export function getButtonClassName(
  variant: ButtonVariant,
  className?: string,
): string {
  const variantClassName = `${styles.button} ${styles[variant]}`;
  return className ? `${variantClassName} ${className}` : variantClassName;
}
