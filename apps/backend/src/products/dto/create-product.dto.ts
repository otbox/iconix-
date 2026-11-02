import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { IsGtin } from '../gtin.util.js';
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

  @ApiProperty({
    description:
      'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  cashPrice!: number;

  @ApiProperty({
    description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  cardPrice!: number;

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
      'Estoque mínimo, em unidades: abaixo dele o produto é "estoque baixo". Também se altera em PATCH /stock/:productId.',
    example: 5,
    minimum: 0,
    maximum: INT4_MAX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  minStock?: number;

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
}
