import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsPositive,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { MAX_PIX_DISCOUNT_PERCENT } from '../../products/pricing.util.js';
import type {
  ManualStockMovementType,
  StockMovementDirection,
} from '../stock.types.js';

const MOVEMENT_TYPES: ManualStockMovementType[] = [
  'purchase',
  'return',
  'supplier_return',
  'adjustment',
  'breakage',
  'inventory',
];

const DIRECTIONS: StockMovementDirection[] = ['in', 'out'];

export class CreateStockMovementDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    enum: MOVEMENT_TYPES,
    description:
      'purchase (compra) e return (devolução de cliente) somam; supplier_return (devolução para o fornecedor) e breakage (quebra / avaria) tiram; adjustment (ajuste manual) soma ou tira conforme direction; inventory (contagem) substitui o estoque pela quantidade.',
  })
  @IsIn(MOVEMENT_TYPES)
  type!: ManualStockMovementType;

  @ApiPropertyOptional({
    enum: DIRECTIONS,
    default: 'out',
    description:
      'Só no ajuste: in soma e out tira. Nos outros tipos o sentido vem do tipo e o campo é recusado.',
  })
  @IsOptional()
  @IsIn(DIRECTIONS)
  direction?: StockMovementDirection;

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

  @ApiPropertyOptional({
    maxLength: 150,
    nullable: true,
    description:
      'Fornecedor em texto livre (#258). Continua aceito; com supplierId, vale o texto quando vier.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplierName?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Fornecedor cadastrado (#306), só na compra e na devolução ao fornecedor. Sem ele e sem supplierName, a compra usa o fornecedor do produto.',
  })
  @IsOptional()
  @IsUUID()
  supplierId?: string | null;

  @ApiPropertyOptional({ maxLength: 50, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  invoiceNumber?: string | null;

  @ApiPropertyOptional({
    description:
      'Custo unitário em centavos. Sem ele, a movimentação guarda o custo atual do produto (o valor dela no balanço).',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  unitCost?: number | null;

  @ApiPropertyOptional({
    description:
      'Preço base (sem desconto, o do cartão) em centavos. Só na compra: passa a ser o preço do produto, junto com o custo.',
    example: 2090,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(INT4_MAX)
  basePrice?: number;

  @ApiPropertyOptional({
    description:
      'Desconto do Pix, em % com até 2 casas. Só na compra: passa a ser o desconto do produto (0 tira o desconto).',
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
