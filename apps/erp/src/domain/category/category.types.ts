export interface Subcategory {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  /** Em ordem alfabética; vazia quando a categoria não tem subcategoria. */
  subcategories: Subcategory[];
}
