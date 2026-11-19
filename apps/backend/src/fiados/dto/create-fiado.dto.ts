import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';

// Espaços nas pontas não contam: "  " vira vazio e cai no IsNotEmpty.
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateFiadoDto {
  @ApiProperty({ maxLength: 120, example: 'Dona Maria' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do cliente.' })
  @MaxLength(120)
  customerName!: string;

  @ApiProperty({
    description: 'Valor devido em centavos, maior que zero.',
    example: 4590,
  })
  @Type(() => Number)
  @IsInt({ message: 'O valor deve ser em centavos, sem casas decimais.' })
  @IsPositive({ message: 'O valor deve ser maior que zero.' })
  @Max(INT4_MAX)
  amount!: number;

  @ApiProperty({
    example: '2026-11-20',
    description:
      'Data prevista do pagamento, AAAA-MM-DD (dia da loja, fuso de São Paulo). Pode ser no passado: o fiado já entra atrasado.',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'A data prevista deve estar no formato AAAA-MM-DD.',
  })
  @IsDateString(
    { strict: true },
    { message: 'A data prevista não é uma data válida.' },
  )
  dueDate!: string;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  note?: string | null;
}
