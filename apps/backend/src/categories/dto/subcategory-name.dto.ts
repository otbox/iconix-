import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// Corpo do cadastro e da renomeação de subcategoria.
export class SubcategoryNameDto {
  @ApiProperty({ maxLength: 100, example: 'Type-C' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}
