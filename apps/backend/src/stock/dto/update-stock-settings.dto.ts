import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';

export class UpdateStockSettingsDto {
  @ApiProperty({
    description:
      'Mínimo padrão da loja, inteiro a partir de zero. Vale para os produtos sem mínimo próprio.',
    example: 3,
  })
  // Corpo JSON: sem @Type, o texto vazio não vira 0 e é recusado.
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  defaultMinStock!: number;
}
