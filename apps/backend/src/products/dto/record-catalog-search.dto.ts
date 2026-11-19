import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RecordCatalogSearchDto {
  @ApiProperty({
    maxLength: 100,
    description:
      'Termo buscado pelo cliente. É gravado sem acento, em minúsculas e com os espaços colapsados.',
    example: 'Relógio',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  term!: string;
}
