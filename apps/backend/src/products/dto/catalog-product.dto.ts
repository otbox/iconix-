import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';

// Formato de produto exposto pro catálogo público: sem campos internos de
// gestão (costPrice, stockQuantity, barcode, imageKey, isActiveInCatalog,
// createdAt, updatedAt).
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
    dto.code = product.code;
    dto.name = product.name;
    dto.category = product.category;
    dto.cashPrice = product.cashPrice;
    dto.cardPrice = product.cardPrice;
    dto.description = product.description;
    dto.imageUrl = product.imageUrl;
    return dto;
  }
}
