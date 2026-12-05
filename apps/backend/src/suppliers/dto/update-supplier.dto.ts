import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { emptyToNull, PHONE_PATTERN, trimText } from './create-supplier.dto.js';

/** Só o que vier no corpo muda. */
export class UpdateSupplierDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @IsNotEmpty({ message: 'name não pode ficar vazio.' })
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({
    maxLength: 20,
    nullable: true,
    description: 'Vazio ou null apaga o telefone.',
  })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone precisa ter de 8 a 20 dígitos, como (27) 99999-0000.',
  })
  phone?: string | null;
}
