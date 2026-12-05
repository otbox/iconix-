import type {
  Product,
  UpdateProductPayload,
} from '../../../domain/product/product.types.js';
import { regularPrices } from '../../../domain/product/promotion.js';

// O que os campos do formulário mostram ao abrir.
export interface ProductFormText {
  name: string;
  category: string;
  subcategoryId: string; // vazio é sem subcategoria
  brand: string;
  variant: string;
  collection: string;
  /** Uma linha por característica; a lista pode ter linhas vazias. */
  highlights: string[];
  minStock: string;
  barcode: string;
  description: string;
  isActiveInCatalog: boolean;
  isFeatured: boolean;
  /** Id do fornecedor; vazio é sem fornecedor. */
  supplierId: string;
}

/**
 * Campos vazios no cadastro; na edição, os dados atuais do produto. Os preços
 * ficam no bloco de precificação (PricingFields), que abre do próprio produto.
 */
export function toProductFormText(product?: Product): ProductFormText {
  if (!product) {
    return {
      name: '',
      category: '',
      subcategoryId: '',
      brand: '',
      variant: '',
      collection: '',
      highlights: [],
      minStock: '',
      barcode: '',
      description: '',
      isActiveInCatalog: true,
      isFeatured: false,
      supplierId: '',
    };
  }
  return {
    name: product.name,
    category: product.category,
    subcategoryId: product.subcategoryId ?? '',
    brand: product.brand ?? '',
    variant: product.variant ?? '',
    collection: product.collection ?? '',
    highlights: [...product.highlights],
    // Diferente do custo, o zero aparece: é o mínimo de verdade do produto.
    minStock: String(product.minStock),
    barcode: product.barcode ?? '',
    description: product.description ?? '',
    isActiveInCatalog: product.isActiveInCatalog,
    isFeatured: product.isFeatured,
    supplierId: product.supplierId ?? '',
  };
}

// O produto como ficou no formulário, já validado e convertido.
export interface EditedProduct {
  name: string;
  category: string;
  subcategoryId: string; // vazio é sem subcategoria
  brand: string; // vazio é sem marca
  variant: string; // vazio é sem detalhe
  collection: string; // vazio é sem coleção
  highlights: string[]; // já sem as linhas vazias (cleanHighlights)
  basePrice: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent: number; // %; sem desconto no Pix é zero
  costPrice: number; // centavos; vazio no formulário é zero
  minStock: number; // vazio no formulário é zero
  barcode: string; // vazio é sem código de barras
  description: string;
  isActiveInCatalog: boolean;
  isFeatured: boolean;
  supplierId: string; // vazio é sem fornecedor
  image: File | null; // só a foto nova
}

/**
 * Só o que mudou vai no PATCH: o que não é enviado fica como está, inclusive
 * a foto atual quando não há foto nova. Não reenviar a categoria também
 * evita que uma categoria antiga, que o backend não aceite mais, impeça
 * salvar outra mudança.
 */
export function buildProductChanges(
  product: Product,
  edited: EditedProduct,
): UpdateProductPayload {
  const changes: UpdateProductPayload = {};
  if (edited.name !== product.name) changes.name = edited.name;
  if (edited.category !== product.category) changes.category = edited.category;
  // Subcategoria tirada vai como texto vazio, e o backend grava null.
  if (edited.subcategoryId !== (product.subcategoryId ?? ''))
    changes.subcategoryId = edited.subcategoryId;
  // Marca e detalhe apagados vão como texto vazio, e o backend grava null.
  if (edited.brand !== (product.brand ?? '')) changes.brand = edited.brand;
  if (edited.variant !== (product.variant ?? ''))
    changes.variant = edited.variant;
  if (edited.collection !== (product.collection ?? ''))
    changes.collection = edited.collection;
  // A lista vai inteira quando muda algo nela, inclusive a ordem.
  if (!sameHighlights(edited.highlights, product.highlights))
    changes.highlights = edited.highlights;
  // Compara com o preço normal: em promoção, o basePrice do backend é o
  // promocional (#243), que não é o que o formulário edita.
  if (edited.basePrice !== regularPrices(product).basePrice)
    changes.basePrice = edited.basePrice;
  if (edited.pixDiscountPercent !== product.pixDiscountPercent)
    changes.pixDiscountPercent = edited.pixDiscountPercent;
  if (edited.costPrice !== product.costPrice)
    changes.costPrice = edited.costPrice;
  if (edited.minStock !== product.minStock) changes.minStock = edited.minStock;
  // Descrição apagada vai como texto vazio, para o backend apagá-la também.
  if (edited.description !== (product.description ?? ''))
    changes.description = edited.description;
  // Código de barras apagado vai como texto vazio, e o backend grava null.
  if (edited.barcode !== (product.barcode ?? ''))
    changes.barcode = edited.barcode;
  if (edited.isActiveInCatalog !== product.isActiveInCatalog)
    changes.isActiveInCatalog = edited.isActiveInCatalog;
  if (edited.isFeatured !== product.isFeatured)
    changes.isFeatured = edited.isFeatured;
  // Fornecedor tirado vai como texto vazio, e o backend grava null.
  if (edited.supplierId !== (product.supplierId ?? ''))
    changes.supplierId = edited.supplierId;
  if (edited.image) changes.image = edited.image;
  return changes;
}

/** As características que vão para o backend: sem espaços nas pontas e sem
 *  as linhas vazias. */
export function cleanHighlights(rows: readonly string[]): string[] {
  return rows.map((row) => row.trim()).filter((row) => row !== '');
}

/** Mesmas características, na mesma ordem. */
export function sameHighlights(
  a: readonly string[],
  b: readonly string[],
): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}
