import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';

export class UpdateStockDto {
  @ApiProperty({ description: 'Estoque mínimo, inteiro a partir de zero.' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  minStock!: number;

  @ApiPropertyOptional({
    description: 'Estoque ideal, inteiro a partir de zero.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  idealStock?: number;

  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string | null;

  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sublocation?: string | null;
}
