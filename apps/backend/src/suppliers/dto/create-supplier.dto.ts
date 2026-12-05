import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// Tira os espaços das pontas: um nome só de espaços vira vazio e é recusado.
export const trimText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

// Telefone vazio é "sem telefone".
export const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

// Dígitos, espaço, parênteses, hífen e o "+" do DDI: "(27) 99999-0000".
export const PHONE_PATTERN = /^\+?[\d\s()-]{8,20}$/;

export class CreateSupplierDto {
  @ApiProperty({ maxLength: 150, example: 'Distrib. Elétrica' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty({ message: 'name não pode ficar vazio.' })
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({
    maxLength: 20,
    nullable: true,
    example: '(27) 99999-0000',
    description: 'Opcional. Vazio ou null fica sem telefone.',
  })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone precisa ter de 8 a 20 dígitos, como (27) 99999-0000.',
  })
  phone?: string | null;
}
