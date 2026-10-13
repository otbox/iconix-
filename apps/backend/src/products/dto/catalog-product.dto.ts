import { ApiProperty } from '@nestjs/swagger';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../../common/constants/product-categories.constant.js';
import { Product } from '../entities/product.entity.js';

// Formato de produto exposto pro catálogo público: sem campos internos de
// gestão (costPrice, stockQuantity, imageKey, isActiveInCatalog, createdAt,
// updatedAt).
export class CatalogProductDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ maxLength: 150 })
  name!: string;

  @ApiProperty({ enum: PRODUCT_CATEGORIES })
  category!: ProductCategory;

  @ApiProperty({
    description:
      'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  cashPrice!: number;

  @ApiProperty({
    description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  cardPrice!: number;

  @ApiProperty({ maxLength: 2000, nullable: true })
  description!: string | null;

  @ApiProperty()
  imageUrl!: string;

  static fromProduct(product: Product): CatalogProductDto {
    const dto = new CatalogProductDto();
    dto.id = product.id;
    dto.name = product.name;
    dto.category = product.category;
    dto.cashPrice = product.cashPrice;
    dto.cardPrice = product.cardPrice;
    dto.description = product.description;
    dto.imageUrl = product.imageUrl;
    return dto;
  }
}
