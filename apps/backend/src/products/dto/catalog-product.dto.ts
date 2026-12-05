import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';
import { calculateEffectivePricing } from '../promotion.util.js';
import { listProductImages } from './product-image-response.dto.js';
import { PRODUCT_COLLECTION_MAX_LENGTH } from '../product-limits.js';

// Formato de produto exposto pro catálogo público: sem campos internos de
// gestão (costPrice, pixDiscountPercent, stockQuantity, barcode, imageKey,
// isActiveInCatalog, createdAt, updatedAt). Do estoque sai só se há saldo (isAvailable), nunca
// a quantidade.
export class CatalogProductDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    description:
      'Código interno do produto, que o cliente cita para a loja (ex: "Y5ZQC").',
    example: 'Y5ZQC',
  })
  code!: string | null;

  @ApiProperty({ maxLength: 150 })
  name!: string;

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
    description:
      'Preço no Pix/dinheiro em vigor, em centavos, com o desconto aplicado (ex: 1986 = R$19,86). Na promoção, já é o promocional.',
    example: 1986,
  })
  pixPrice!: number;

  @ApiProperty({
    description:
      'Preço base em vigor (o do cartão) em centavos (ex: 2090 = R$20,90). Na promoção, já é o promocional.',
    example: 2090,
  })
  basePrice!: number;

  @ApiProperty({
    description:
      'Preço base normal (o "de" no cartão) em centavos, só enquanto a promoção vale; null fora dela.',
    example: 2490,
    nullable: true,
  })
  originalPrice!: number | null;

  @ApiProperty({
    description:
      'Preço Pix normal (o "de" no Pix) em centavos, só enquanto a promoção vale; null fora dela.',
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

  @ApiProperty({ maxLength: 2000, nullable: true })
  description!: string | null;

  @ApiProperty()
  imageUrl!: string;

  @ApiProperty({
    description:
      'URLs das fotos do produto: a principal primeiro (a mesma de imageUrl), depois as adicionais.',
    type: [String],
  })
  images!: string[];

  @ApiProperty({
    description:
      'false quando o produto está esgotado (sem saldo em estoque). A quantidade não é exposta.',
    example: true,
  })
  isAvailable!: boolean;

  @ApiProperty({
    description:
      'Se o produto aparece em "Destaques da Semana" na vitrine (destaque manual do ERP).',
    example: false,
  })
  isFeatured!: boolean;

  static fromProduct(
    product: Product,
    now: Date = new Date(),
  ): CatalogProductDto {
    const pricing = calculateEffectivePricing(product, now);
    const dto = new CatalogProductDto();
    dto.id = product.id;
    dto.code = product.code;
    dto.name = product.name;
    dto.category = product.category;
    dto.subcategoryId = product.subcategoryId ?? null;
    dto.subcategory = product.subcategory?.name ?? null;
    dto.collection = product.collection;
    dto.highlights = product.highlights ?? [];
    dto.pixPrice = pricing.pixPrice;
    dto.basePrice = pricing.basePrice;
    dto.originalPrice = pricing.originalPrice;
    dto.originalPixPrice = pricing.originalPixPrice;
    dto.promotionEndsAt = pricing.promotionEndsAt;
    dto.description = product.description;
    dto.imageUrl = product.imageUrl;
    dto.images = listProductImages(product).map((image) => image.url);
    dto.isAvailable = product.stockQuantity > 0;
    dto.isFeatured = product.isFeatured;
    return dto;
  }
}
