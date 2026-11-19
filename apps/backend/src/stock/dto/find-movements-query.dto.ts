import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { IsDateKey } from '../../common/validators/is-date-key.decorator.js';
import type { StockMovementType } from '../stock.types.js';

export const MAX_MOVEMENTS_LIMIT = 500;

export const RECORD_TYPES: StockMovementType[] = [
  'purchase',
  'return',
  'supplier_return',
  'adjustment',
  'breakage',
  'inventory',
  'sale',
  'initial',
];

/** Período pelo dia da movimentação, AAAA-MM-DD, com as duas pontas. */
export class MovementsPeriodQueryDto {
  @ApiPropertyOptional({
    example: '2026-10-01',
    description:
      'Primeiro dia (AAAA-MM-DD, incluído). Sem ele, desde o início.',
  })
  @IsOptional()
  @IsDateKey()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-10-31',
    description: 'Último dia (AAAA-MM-DD, incluído). Sem ele, sem limite.',
  })
  @IsOptional()
  @IsDateKey()
  to?: string;
}

export class FindMovementsQueryDto extends MovementsPeriodQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só as movimentações deste produto.',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({
    enum: RECORD_TYPES,
    description: 'Só as movimentações deste tipo.',
  })
  @IsOptional()
  @IsIn(RECORD_TYPES)
  type?: StockMovementType;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_MOVEMENTS_LIMIT,
    description: 'Quantas movimentações voltar, das mais novas.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_MOVEMENTS_LIMIT)
  limit?: number;
}
