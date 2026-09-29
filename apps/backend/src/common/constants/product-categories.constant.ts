export const PRODUCT_CATEGORIES = [
  'Alimentos',
  'Bebidas',
  'Limpeza',
  'Higiene e Beleza',
  'Vestuário',
  'Eletrônicos',
  'Papelaria',
  'Outros',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

function normalizeForComparison(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeCategory(value: string): ProductCategory | undefined {
  const normalized = normalizeForComparison(value);
  return PRODUCT_CATEGORIES.find(
    (category) => normalizeForComparison(category) === normalized,
  );
}
