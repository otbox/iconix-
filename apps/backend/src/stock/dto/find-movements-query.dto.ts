import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const MAX_MOVEMENTS_LIMIT = 500;

export class FindMovementsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só as movimentações deste produto.',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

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
