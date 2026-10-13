// Categorias usadas como seed inicial da tabela `categories`, pra produtos
// cadastrados antes desta tabela existir continuarem com uma categoria
// válida. Depois da seed, o cliente tem liberdade de criar outras.
export const DEFAULT_CATEGORIES = [
  'Alimentos',
  'Bebidas',
  'Limpeza',
  'Higiene e Beleza',
  'Vestuário',
  'Eletrônicos',
  'Papelaria',
  'Outros',
] as const;
