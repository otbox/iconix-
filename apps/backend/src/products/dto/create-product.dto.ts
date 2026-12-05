import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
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
import {
  PRODUCT_BRAND_MAX_LENGTH,
  PRODUCT_COLLECTION_MAX_LENGTH,
  PRODUCT_HIGHLIGHT_MAX_LENGTH,
  PRODUCT_HIGHLIGHTS_MAX_ITEMS,
  PRODUCT_VARIANT_MAX_LENGTH,
} from '../product-limits.js';
import { emptyTextToNull, jsonTextList } from './optional-text.transform.js';

export class CreateProductDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  category!: string;

  @ApiPropertyOptional({
    description:
      'Subcategoria (id) da mesma categoria do produto. Vazio ou ausente: sem subcategoria.',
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
    description: 'Marca do produto. Vazio é sem marca.',
    example: 'PowerMax',
    maxLength: PRODUCT_BRAND_MAX_LENGTH,
    nullable: true,
  })
  @IsOptional()
  @Transform(emptyTextToNull)
  @IsString()
  @MaxLength(PRODUCT_BRAND_MAX_LENGTH)
  brand?: string | null;

  @ApiPropertyOptional({
    description: 'Detalhe ou variação do produto. Vazio é sem detalhe.',
    example: 'Longa Duração',
    maxLength: PRODUCT_VARIANT_MAX_LENGTH,
    nullable: true,
  })
  @IsOptional()
  @Transform(emptyTextToNull)
  @IsString()
  @MaxLength(PRODUCT_VARIANT_MAX_LENGTH)
  variant?: string | null;

  @ApiPropertyOptional({
    description: 'Coleção do produto. Vazio é sem coleção.',
    example: 'Coleção Essencial',
    maxLength: PRODUCT_COLLECTION_MAX_LENGTH,
    nullable: true,
  })
  @IsOptional()
  @Transform(emptyTextToNull)
  @IsString()
  @MaxLength(PRODUCT_COLLECTION_MAX_LENGTH)
  collection?: string | null;

  @ApiPropertyOptional({
    description:
      'Características, como JSON de uma lista de textos (ex.: ["Bateria 8h"]). Lista vazia é sem características.',
    type: [String],
    maxItems: PRODUCT_HIGHLIGHTS_MAX_ITEMS,
  })
  @IsOptional()
  @Transform(jsonTextList)
  @IsArray()
  @ArrayMaxSize(PRODUCT_HIGHLIGHTS_MAX_ITEMS)
  @IsString({ each: true })
  @MaxLength(PRODUCT_HIGHLIGHT_MAX_LENGTH, { each: true })
  highlights?: string[];

  @ApiProperty({
    description:
      'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
    example: 2090,
    maximum: INT4_MAX,
  })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(INT4_MAX, { message: maxPriceMessage })
  basePrice!: number;

  @ApiPropertyOptional({
    description:
      'Desconto do Pix sobre o preço base, em % com até 2 casas (ex: 5 = 5%). Sem ele, não há desconto.',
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
      'Quantidade inicial em estoque, em unidades. Entra no histórico como movimentação "initial"; depois, o estoque só muda por /stock/movements ou venda.',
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

  @ApiPropertyOptional({
    description:
      'Estoque mínimo do produto, em unidades: com o saldo nele ou abaixo, o produto é crítico. Sem ele (ou vazio), o produto usa o mínimo padrão da loja. Também se altera em PATCH /stock/:productId.',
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
    description:
      'Se o produto aparece em "Destaques da Semana" na vitrine do catálogo (envie "true" ou "false").',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' || value === 'false' ? value === 'true' : value,
  )
  @IsBoolean()
  isFeatured?: boolean;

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
