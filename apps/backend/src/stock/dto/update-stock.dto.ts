import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { toMinStockValue } from '../../common/validators/min-stock.transform.js';

export class UpdateStockDto {
  @ApiProperty({
    description:
      'Estoque mínimo do produto, inteiro a partir de zero. Null volta ao mínimo padrão da loja.',
    nullable: true,
  })
  // Obrigatório, mas o null vale: só ele pula a validação.
  @ValidateIf((dto: UpdateStockDto) => dto.minStock !== null)
  @Transform(toMinStockValue)
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  minStock!: number | null;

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
