import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { IsValidCategory } from '../../common/validators/is-valid-category.decorator.js';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../../common/constants/product-categories.constant.js';

export class UpdateProductDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ enum: PRODUCT_CATEGORIES })
  @IsOptional()
  @IsValidCategory()
  category?: ProductCategory;

  @ApiPropertyOptional({
    description:
      'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  cashPrice?: number;

  @ApiPropertyOptional({
    description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  cardPrice?: number;

  @ApiPropertyOptional({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  costPrice?: number;

  @ApiPropertyOptional({
    description: 'Quantidade em estoque, em unidades (inteiro, 0 ou mais)',
    example: 12,
    minimum: 0,
    maximum: INT4_MAX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  stockQuantity?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Se o produto deve aparecer no catálogo público.',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' || value === 'false' ? value === 'true' : value,
  )
  @IsBoolean()
  isActiveInCatalog?: boolean;
}
