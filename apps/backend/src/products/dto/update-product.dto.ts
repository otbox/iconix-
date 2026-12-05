import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { maxPriceMessage } from '../../common/constants/max-price.message.js';
import { toMinStockValue } from '../../common/validators/min-stock.transform.js';
import { IsGtin } from '../gtin.util.js';
import { MAX_PIX_DISCOUNT_PERCENT } from '../pricing.util.js';

export class UpdateProductDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({
    description:
      'Subcategoria (id) da mesma categoria do produto. Vazio tira a subcategoria. Ao trocar só a categoria, a subcategoria antiga (de outra categoria) sai.',
    nullable: true,
  })
  @IsOptional()
  // O multipart não manda null: o texto vazio é o "sem subcategoria".
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  )
  @IsUUID()
  subcategoryId?: string | null;

  @ApiPropertyOptional({
    description:
      'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
    example: 2090,
    maximum: INT4_MAX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(INT4_MAX, { message: maxPriceMessage })
  basePrice?: number;

  @ApiPropertyOptional({
    description:
      'Desconto do Pix sobre o preço base, em % com até 2 casas (ex: 5 = 5%). Zero tira o desconto.',
    example: 5,
    minimum: 0,
    maximum: MAX_PIX_DISCOUNT_PERCENT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PIX_DISCOUNT_PERCENT)
  pixDiscountPercent?: number;

  @ApiPropertyOptional({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
    maximum: INT4_MAX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX, { message: maxPriceMessage })
  costPrice?: number;

  @ApiPropertyOptional({
    description:
      'Estoque mínimo do produto, em unidades: com o saldo nele ou abaixo, o produto é crítico. Vazio volta ao mínimo padrão da loja. O saldo não muda aqui, só por /stock/movements ou venda.',
    example: 5,
    minimum: 0,
    maximum: INT4_MAX,
    nullable: true,
  })
  @IsOptional()
  @Transform(toMinStockValue)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  minStock?: number | null;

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

  @ApiPropertyOptional({
    description:
      'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14). Vazio apaga o código.',
    example: '7891033481026',
    nullable: true,
  })
  @IsOptional()
  // O multipart não manda null: o texto vazio é o "sem código de barras",
  // e o null passa pelo @IsOptional sem ser validado.
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  )
  @IsGtin()
  barcode?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Fornecedor do produto (veja GET /api/v1/suppliers). Vazio ou null deixa sem fornecedor.',
  })
  @IsOptional()
  // O multipart não manda null: o texto vazio é o "sem fornecedor".
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  )
  @IsUUID()
  supplierId?: string | null;
}
