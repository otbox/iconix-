import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';

/** Itens de um lote: o bastante para uma caixa grande lida item a item. */
export const MAX_BATCH_ITEMS = 200;

/** Um produto da entrada por leitura: o código lido (ou o id) e as unidades. */
export class StockEntryBatchItemDto {
  @ApiPropertyOptional({
    description:
      'Código de barras ou código interno lido. Obrigatório quando não vem o productId.',
    example: '7891033481026',
    maxLength: 32,
  })
  @ValidateIf((item: StockEntryBatchItemDto) => item.productId === undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  code?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Id do produto, no lugar do código. Com os dois, vale o id.',
  })
  @ValidateIf((item: StockEntryBatchItemDto) => item.code === undefined)
  @IsUUID()
  productId?: string;

  @ApiProperty({
    description: 'Unidades que entram, a partir de 1.',
    example: 3,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  quantity!: number;
}

/**
 * Entrada por leitura (#308): vários produtos de uma vez, como compras, numa
 * transação só. Um código que não existe desfaz o lote inteiro.
 */
export class CreateStockEntryBatchDto {
  @ApiProperty({ example: '2026-11-18', description: 'AAAA-MM-DD.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @ApiProperty({ type: [StockEntryBatchItemDto], maxItems: MAX_BATCH_ITEMS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BATCH_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => StockEntryBatchItemDto)
  items!: StockEntryBatchItemDto[];

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Fornecedor cadastrado de todo o lote (#306). Sem ele e sem supplierName, cada produto usa o seu.',
  })
  @IsOptional()
  @IsUUID()
  supplierId?: string | null;

  @ApiPropertyOptional({ maxLength: 150, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplierName?: string | null;

  @ApiPropertyOptional({ maxLength: 50, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  invoiceNumber?: string | null;

  @ApiPropertyOptional({
    maxLength: 255,
    nullable: true,
    description: 'Sem ele, a movimentação sai com "Entrada por leitura".',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string | null;
}
