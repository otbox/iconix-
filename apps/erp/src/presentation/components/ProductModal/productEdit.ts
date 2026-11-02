import type {
  Product,
  UpdateProductPayload,
} from '../../../domain/product/product.types.js';
import { formatCentsForInput } from './priceInput.js';

// O que os campos do formulário mostram ao abrir.
export interface ProductFormText {
  name: string;
  category: string;
  cashPrice: string;
  cardPrice: string;
  costPrice: string;
  minStock: string;
  barcode: string;
  description: string;
  isActiveInCatalog: boolean;
}

/**
 * Campos vazios no cadastro; na edição, os dados atuais do produto. O custo
 * zero, que o backend grava quando o cadastro não informa o custo, abre
 * vazio, como ficou no cadastro.
 */
export function toProductFormText(product?: Product): ProductFormText {
  if (!product) {
    return {
      name: '',
      category: '',
      cashPrice: '',
      cardPrice: '',
      costPrice: '',
      minStock: '',
      barcode: '',
      description: '',
      isActiveInCatalog: true,
    };
  }
  return {
    name: product.name,
    category: product.category,
    cashPrice: formatCentsForInput(product.cashPrice),
    cardPrice: formatCentsForInput(product.cardPrice),
    costPrice: product.costPrice ? formatCentsForInput(product.costPrice) : '',
    // Diferente do custo, o zero aparece: é o mínimo de verdade do produto.
    minStock: String(product.minStock),
    barcode: product.barcode ?? '',
    description: product.description ?? '',
    isActiveInCatalog: product.isActiveInCatalog,
  };
}

// O produto como ficou no formulário, já validado e convertido.
export interface EditedProduct {
  name: string;
  category: string;
  cashPrice: number; // centavos; preço à vista (Pix/dinheiro)
  cardPrice: number; // centavos; preço no cartão
  costPrice: number; // centavos; vazio no formulário é zero
  minStock: number; // vazio no formulário é zero
  barcode: string; // vazio é sem código de barras
  description: string;
  isActiveInCatalog: boolean;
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
  if (edited.cashPrice !== product.cashPrice)
    changes.cashPrice = edited.cashPrice;
  if (edited.cardPrice !== product.cardPrice)
    changes.cardPrice = edited.cardPrice;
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
  if (edited.image) changes.image = edited.image;
  return changes;
}
