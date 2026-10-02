import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { IsValidCategory } from '../../common/validators/is-valid-category.decorator.js';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../../common/constants/product-categories.constant.js';

export class CreateProductDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiProperty({ enum: PRODUCT_CATEGORIES })
  @IsValidCategory()
  category!: ProductCategory;

  @ApiProperty({
    description: 'Preço de venda em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  sellingPrice!: number;

  @ApiPropertyOptional({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  costPrice?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
