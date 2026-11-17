import type {
  Product,
  UpdateProductPayload,
} from '../../../domain/product/product.types.js';

// O que os campos do formulário mostram ao abrir.
export interface ProductFormText {
  name: string;
  category: string;
  brand: string;
  variant: string;
  minStock: string;
  barcode: string;
  description: string;
  isActiveInCatalog: boolean;
  isFeatured: boolean;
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
      brand: '',
      variant: '',
      minStock: '',
      barcode: '',
      description: '',
      isActiveInCatalog: true,
      isFeatured: false,
    };
  }
  return {
    name: product.name,
    category: product.category,
    brand: product.brand ?? '',
    variant: product.variant ?? '',
    // Diferente do custo, o zero aparece: é o mínimo de verdade do produto.
    minStock: String(product.minStock),
    barcode: product.barcode ?? '',
    description: product.description ?? '',
    isActiveInCatalog: product.isActiveInCatalog,
    isFeatured: product.isFeatured,
  };
}

// O produto como ficou no formulário, já validado e convertido.
export interface EditedProduct {
  name: string;
  category: string;
  brand: string; // vazio é sem marca
  variant: string; // vazio é sem detalhe
  basePrice: number; // centavos; preço base (o do cartão), sem desconto
  pixDiscountPercent: number; // %; sem desconto no Pix é zero
  costPrice: number; // centavos; vazio no formulário é zero
  minStock: number; // vazio no formulário é zero
  barcode: string; // vazio é sem código de barras
  description: string;
  isActiveInCatalog: boolean;
  isFeatured: boolean;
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
  // Marca e detalhe apagados vão como texto vazio, e o backend grava null.
  if (edited.brand !== (product.brand ?? '')) changes.brand = edited.brand;
  if (edited.variant !== (product.variant ?? ''))
    changes.variant = edited.variant;
  if (edited.basePrice !== product.basePrice)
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
  if (edited.image) changes.image = edited.image;
  return changes;
}
