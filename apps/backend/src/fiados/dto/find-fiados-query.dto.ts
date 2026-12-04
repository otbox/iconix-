import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { FIADO_FILTERS, type FiadoFilter } from '../fiado.types.js';

export class FindFiadosQueryDto {
  @ApiPropertyOptional({
    enum: FIADO_FILTERS,
    description:
      'pending: não pagos; dueToday: não pagos que vencem hoje; overdue: não pagos com data prevista antes de hoje; paid: pagos. Sem filtro, todos.',
  })
  @IsOptional()
  @IsIn(FIADO_FILTERS)
  filter?: FiadoFilter;
}
