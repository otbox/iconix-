import type { ProductListItem } from './productListItem.js';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** "129,90": na tabela o "R$" vai numa linha à parte, como no Figma. */
export function formatAmount(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** "R$ 119,90". */
export function formatCurrency(cents: number): string {
  return currencyFormatter.format(cents / 100);
}

/** "Malhas Sul • Tam M/G"; só o que o produto tiver. */
export function describeBrand(item: ProductListItem): string {
  return [item.extras.brand, item.extras.variant].filter(Boolean).join(' • ');
}
