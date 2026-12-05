import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';
import {
  calculateEffectivePricing,
  getPromotionStatus,
  PROMOTION_TYPES,
  readPromotion,
  type PromotionStatus,
  type PromotionType,
} from '../promotion.util.js';
import {
  listProductImages,
  ProductImageResponseDto,
} from './product-image-response.dto.js';
import {
  PRODUCT_BRAND_MAX_LENGTH,
  PRODUCT_COLLECTION_MAX_LENGTH,
  PRODUCT_VARIANT_MAX_LENGTH,
} from '../product-limits.js';

// A promoção gravada no produto, com a situação dela hoje (#243).
export class ProductPromotionDto {
  @ApiProperty({ enum: PROMOTION_TYPES })
  type!: PromotionType;

  @ApiProperty({
    description: '% inteiro (percent) ou centavos (fixed).',
    example: 20,
  })
  value!: number;

  @ApiProperty({
    description: 'Primeiro dia (AAAA-MM-DD).',
    example: '2026-11-01',
  })
  startsOn!: string;

  @ApiProperty({
    description: 'Último dia, inclusive (AAAA-MM-DD).',
    example: '2026-11-10',
  })
  endsOn!: string;

  @ApiProperty({
    enum: ['scheduled', 'active', 'expired'],
    description:
      'scheduled: ainda não começou; active: vigente; expired: já terminou.',
  })
  status!: PromotionStatus;
}
import type { Supplier } from '../../suppliers/entities/supplier.entity.js';

// Produto como o ERP o recebe. No lugar da entidade, para o preço Pix e o
// valor do desconto, que não existem no banco, saírem junto com o resto.
export class ProductResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    description:
      'Código interno do produto, gerado pelo backend e imutável (ex: "Y5ZQC").',
    example: 'Y5ZQC',
    nullable: true,
  })
  code!: string | null;

  @ApiProperty({ maxLength: 150 })
  name!: string;

  @ApiProperty({
    description: 'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14).',
    example: '7891033481026',
    nullable: true,
  })
  barcode!: string | null;

  @ApiProperty({ maxLength: 100 })
  category!: string;

  @ApiProperty({
    description: 'Id da subcategoria (da mesma categoria) ou null.',
    nullable: true,
  })
  subcategoryId!: string | null;

  @ApiProperty({
    description: 'Nome da subcategoria ou null.',
    nullable: true,
    example: 'Type-C',
  })
  subcategory!: string | null;

  @ApiProperty({
    description: 'Marca do produto. Null quando não tem.',
    example: 'PowerMax',
    nullable: true,
    maxLength: PRODUCT_BRAND_MAX_LENGTH,
  })
  brand!: string | null;

  @ApiProperty({
    description: 'Detalhe ou variação do produto. Null quando não tem.',
    example: 'Longa Duração',
    nullable: true,
    maxLength: PRODUCT_VARIANT_MAX_LENGTH,
  })
  variant!: string | null;

  @ApiProperty({
    description: 'Coleção do produto. Null quando não tem.',
    example: 'Coleção Essencial',
    nullable: true,
    maxLength: PRODUCT_COLLECTION_MAX_LENGTH,
  })
  collection!: string | null;

  @ApiProperty({
    description:
      'Características do produto, na ordem de exibição. Vazia quando não tem.',
    example: ['Bateria com até 8 horas de uso'],
    type: [String],
  })
  highlights!: string[];

  @ApiProperty({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
  })
  costPrice!: number;

  @ApiProperty({
    description:
      'Preço base em vigor (o do cartão) em centavos: o promocional enquanto a promoção vale, senão o normal.',
    example: 2090,
  })
  basePrice!: number;

  @ApiProperty({
    description:
      'Preço base normal em centavos, só enquanto a promoção vale; null fora dela.',
    example: 2490,
    nullable: true,
  })
  originalPrice!: number | null;

  @ApiProperty({
    description:
      'Preço Pix normal em centavos, só enquanto a promoção vale; null fora dela.',
    example: 2366,
    nullable: true,
  })
  originalPixPrice!: number | null;

  @ApiProperty({
    description:
      'Fim da promoção vigente (ISO 8601, fim do último dia em São Paulo); null fora dela.',
    example: '2026-11-11T02:59:59.999Z',
    nullable: true,
  })
  promotionEndsAt!: string | null;

  @ApiProperty({
    description:
      'Promoção gravada (vigente, agendada ou encerrada); null quando não há.',
    type: ProductPromotionDto,
    nullable: true,
  })
  promotion!: ProductPromotionDto | null;

  @ApiProperty({
    description: 'Desconto do Pix sobre o preço base, em % (0 = sem desconto)',
    example: 5,
  })
  pixDiscountPercent!: number;

  @ApiProperty({
    description:
      'Desconto do Pix em centavos (preço base em vigor − preço Pix). Calculado, somente leitura.',
    example: 104,
  })
  pixDiscountAmount!: number;

  @ApiProperty({
    description:
      'Preço no Pix/dinheiro em vigor, em centavos, com o desconto aplicado. Calculado, somente leitura.',
    example: 1986,
  })
  pixPrice!: number;

  @ApiProperty({
    description:
      'Quantidade em estoque, em unidades. Fica negativa quando uma venda sai sem saldo.',
    example: 12,
  })
  stockQuantity!: number;

  @ApiProperty({
    description:
      'Estoque mínimo que vale para o produto, em unidades: o dele ou, sem um, o padrão da loja. No mínimo ou abaixo, o produto é crítico.',
    example: 10,
  })
  minStock!: number;

  @ApiProperty({
    description:
      'Estoque mínimo do próprio produto; null quando ele usa o padrão da loja.',
    example: 10,
    nullable: true,
  })
  productMinStock!: number | null;

  @ApiProperty({ description: 'Estoque ideal, em unidades.', example: 40 })
  idealStock!: number;

  @ApiProperty({ nullable: true, maxLength: 100 })
  location!: string | null;

  @ApiProperty({ nullable: true, maxLength: 100 })
  sublocation!: string | null;

  @ApiProperty({ maxLength: 2000, nullable: true })
  description!: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Fornecedor do produto (#306). Null quando não tem.',
  })
  supplierId!: string | null;

  @ApiProperty({
    nullable: true,
    example: 'Distrib. Elétrica',
    description:
      'Nome do fornecedor do produto, para a lista não buscar um por um. Null sem fornecedor.',
  })
  supplierName!: string | null;

  @ApiProperty()
  imageUrl!: string;

  @ApiProperty()
  imageKey!: string;

  @ApiProperty({
    description:
      'Fotos do produto: a principal primeiro (a mesma de imageUrl), depois as adicionais.',
    type: [ProductImageResponseDto],
  })
  images!: ProductImageResponseDto[];

  @ApiProperty({
    description: 'Se o produto deve aparecer no catálogo público.',
  })
  isActiveInCatalog!: boolean;

  @ApiProperty({
    description: 'Se o produto aparece em "Destaques da Semana" no catálogo.',
  })
  isFeatured!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  /**
   * `defaultMinStock`: o mínimo padrão da loja, para quem não tem o próprio.
   * `suppliers` traz os fornecedores pelo id (SuppliersService.findByIds);
   * sem ele, ou com um id que não está lá, o nome sai null.
   * `now`: o instante em que a promoção é avaliada.
   */
  static fromProduct(
    product: Product,
    defaultMinStock: number,
    suppliers?: ReadonlyMap<string, Supplier>,
    now: Date = new Date(),
  ): ProductResponseDto {
    const pricing = calculateEffectivePricing(product, now);
    const promotion = readPromotion(product);
    const dto = new ProductResponseDto();
    dto.id = product.id;
    dto.code = product.code;
    dto.name = product.name;
    dto.barcode = product.barcode;
    dto.category = product.category;
    dto.subcategoryId = product.subcategoryId ?? null;
    dto.subcategory = product.subcategory?.name ?? null;
    dto.brand = product.brand;
    dto.variant = product.variant;
    dto.collection = product.collection;
    dto.highlights = product.highlights ?? [];
    dto.costPrice = product.costPrice;
    dto.basePrice = pricing.basePrice;
    dto.originalPrice = pricing.originalPrice;
    dto.originalPixPrice = pricing.originalPixPrice;
    dto.promotionEndsAt = pricing.promotionEndsAt;
    dto.promotion = promotion
      ? { ...promotion, status: getPromotionStatus(promotion, now) }
      : null;
    dto.pixDiscountPercent = product.pixDiscountPercent;
    dto.pixDiscountAmount = pricing.pixDiscountAmount;
    dto.pixPrice = pricing.pixPrice;
    dto.stockQuantity = product.stockQuantity;
    dto.minStock = product.minStock ?? defaultMinStock;
    dto.productMinStock = product.minStock;
    dto.idealStock = product.idealStock;
    dto.location = product.location;
    dto.sublocation = product.sublocation;
    dto.description = product.description;
    dto.supplierId = product.supplierId ?? null;
    dto.supplierName = product.supplierId
      ? (suppliers?.get(product.supplierId)?.name ?? null)
      : null;
    dto.imageUrl = product.imageUrl;
    dto.imageKey = product.imageKey;
    dto.images = listProductImages(product);
    dto.isActiveInCatalog = product.isActiveInCatalog;
    dto.isFeatured = product.isFeatured;
    dto.createdAt = product.createdAt;
    dto.updatedAt = product.updatedAt;
    return dto;
  }
}
