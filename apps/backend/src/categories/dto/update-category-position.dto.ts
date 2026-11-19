import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min, ValidateIf } from 'class-validator';

export class UpdateCategoryPositionDto {
  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 0,
    description:
      'Nova posição de exibição (0 = primeira). null tira a posição: a categoria volta para o fim, em ordem alfabética.',
    example: 0,
  })
  // Só o null passa sem número; ausente, negativo ou fracionado é 400.
  @ValidateIf((dto: UpdateCategoryPositionDto) => dto.position !== null)
  @IsInt()
  @Min(0)
  position!: number | null;
}
