import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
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
    description: 'Preço de venda em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  price?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
