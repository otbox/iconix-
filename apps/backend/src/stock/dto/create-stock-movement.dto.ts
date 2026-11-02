import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import type { ManualStockMovementType } from '../stock.types.js';

const MOVEMENT_TYPES: ManualStockMovementType[] = [
  'purchase',
  'return',
  'adjustment',
  'inventory',
];

export class CreateStockMovementDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    enum: MOVEMENT_TYPES,
    description:
      'purchase (compra com NF-e) e return (devolução) somam; adjustment (ajuste/quebra) tira; inventory (contagem) substitui o estoque pela quantidade.',
  })
  @IsIn(MOVEMENT_TYPES)
  type!: ManualStockMovementType;

  @ApiProperty({
    description:
      'Unidades que entram ou saem, sempre positivas. No inventário é a quantidade contada (zero vale).',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  quantity!: number;

  @ApiProperty({ example: '2026-10-21', description: 'AAAA-MM-DD.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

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
    description: 'Custo unitário em centavos.',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  unitCost?: number | null;

  @ApiPropertyOptional({ maxLength: 50, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  lot?: string | null;

  @ApiPropertyOptional({
    example: '2027-03',
    description: 'Validade, AAAA-MM.',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  expiresAt?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string | null;
}
