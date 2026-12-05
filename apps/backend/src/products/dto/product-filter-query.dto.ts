import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

// Filtro opcional das listagens de produto (ERP e catálogo). Sem nenhum,
// a lista vem inteira, como antes.
export class ProductFilterQueryDto {
  @ApiPropertyOptional({
    description:
      'Nome da categoria (mesma grafia aceita no cadastro: acento e maiúsculas não contam).',
    example: 'Cabos',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  category?: string;

  @ApiPropertyOptional({
    description: 'Id da subcategoria. Com a categoria, só os produtos do par.',
  })
  @IsOptional()
  @IsUUID()
  subcategoryId?: string;
}
