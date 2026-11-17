import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';
import { calculatePixPricing } from '../pricing.util.js';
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
      'Preço no Pix/dinheiro em centavos, com o desconto aplicado (ex: 1986 = R$19,86)',
    example: 1986,
  })
  pixPrice!: number;

  @ApiProperty({
    description:
      'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  basePrice!: number;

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

  static fromProduct(product: Product): CatalogProductDto {
    const dto = new CatalogProductDto();
    dto.id = product.id;
    dto.code = product.code;
    dto.name = product.name;
    dto.category = product.category;
    dto.collection = product.collection;
    dto.highlights = product.highlights ?? [];
    dto.pixPrice = calculatePixPricing(
      product.basePrice,
      product.pixDiscountPercent,
    ).pixPrice;
    dto.basePrice = product.basePrice;
    dto.description = product.description;
    dto.imageUrl = product.imageUrl;
    dto.images = listProductImages(product).map((image) => image.url);
    dto.isAvailable = product.stockQuantity > 0;
    dto.isFeatured = product.isFeatured;
    return dto;
  }
}
