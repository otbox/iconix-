import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { OpeningHoursDto } from './opening-hours.dto.js';

// Tira os espaços das pontas; o texto que sobra vazio é recusado pelo
// @IsNotEmpty (para esconder o bloco, mande null).
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

function storeText(maxLength: number, description: string, example: string) {
  return [
    ApiPropertyOptional({
      type: 'string',
      nullable: true,
      maxLength,
      description: `${description} null esconde o bloco no catálogo.`,
      example,
    }),
    IsOptional(),
    Transform(trim),
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
  ];
}

function applyAll(decorators: PropertyDecorator[]): PropertyDecorator {
  return (target, key) => decorators.forEach((apply) => apply(target, key));
}

// Só os campos enviados mudam. Ausente = mantém; null = esconde o bloco.
export class UpdateStoreDto {
  @ApiPropertyOptional({
    type: [OpeningHoursDto],
    maxItems: 7,
    description:
      'Dias de atendimento (substitui a tabela inteira). Dia fora da lista = fechado; lista vazia = fechado todos os dias.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => OpeningHoursDto)
  openingHours?: OpeningHoursDto[];

  @applyAll(
    storeText(
      300,
      'Endereço de retirada (card "Retirada Local").',
      'R. Dorva Banharo Salgueiro, 120 - Centro, Cajamar - SP, 07750-765',
    ),
  )
  pickupAddress?: string | null;

  @applyAll(storeText(100, 'Título da garantia.', 'Garantia Loja ES'))
  warrantyTitle?: string | null;

  @applyAll(
    storeText(
      300,
      'Texto da garantia no card da vitrine.',
      'Garantia de até 30 dias apenas para defeitos de fábrica.',
    ),
  )
  warrantyExchangePolicy?: string | null;

  @applyAll(
    storeText(
      150,
      'Texto curto da garantia na página do produto.',
      'Até 30 dias, só defeitos de fábrica',
    ),
  )
  warrantyPeriod?: string | null;

  @applyAll(
    storeText(
      100,
      'Local do estoque na página do produto esgotado.',
      'Estoque Central',
    ),
  )
  stockLocation?: string | null;

  @applyAll(
    storeText(
      200,
      'Aviso do card "Procurando mais?".',
      'Chegam novidades todas as sextas na loja!',
    ),
  )
  newArrivalsNotice?: string | null;
}
