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
import { IsGtin } from '../gtin.util.js';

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
    description:
      'Estoque mínimo, em unidades: abaixo dele o produto é "estoque baixo". O saldo não muda aqui, só por /stock/movements ou venda.',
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
}
