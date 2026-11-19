import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MOST_SEARCHED_DEFAULT_LIMIT = 4;
export const MOST_SEARCHED_MAX_LIMIT = 10;

export class MostSearchedQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: MOST_SEARCHED_MAX_LIMIT,
    default: MOST_SEARCHED_DEFAULT_LIMIT,
    description: 'Quantos produtos devolver.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MOST_SEARCHED_MAX_LIMIT)
  limit: number = MOST_SEARCHED_DEFAULT_LIMIT;
}
