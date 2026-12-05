import { ApiProperty } from '@nestjs/swagger';
import { OpeningHoursDto } from './opening-hours.dto.js';

// Resposta de GET e PATCH /api/v1/store. isOpen, todayOpensAt e
// todayClosesAt são calculados na hora da leitura, no relógio da loja.
export class StoreDto {
  @ApiProperty({
    type: [OpeningHoursDto],
    description:
      'Dias de atendimento, de domingo a sábado. Dia fora da lista = fechado.',
  })
  openingHours!: OpeningHoursDto[];

  @ApiProperty({
    description:
      'Se a loja está aberta agora (horário de São Paulo): da abertura até antes do fechamento de hoje.',
  })
  isOpen!: boolean;

  @ApiProperty({
    type: 'string',
    nullable: true,
    description: 'Abertura de hoje (HH:MM); null se hoje não tem atendimento.',
    example: '09:00',
  })
  todayOpensAt!: string | null;

  @ApiProperty({
    type: 'string',
    nullable: true,
    description:
      'Fechamento de hoje (HH:MM); null se hoje não tem atendimento.',
    example: '18:00',
  })
  todayClosesAt!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  pickupAddress!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  warrantyTitle!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  warrantyExchangePolicy!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  warrantyPeriod!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  stockLocation!: string | null;

  @ApiProperty({ type: 'string', nullable: true })
  newArrivalsNotice!: string | null;

  @ApiProperty()
  updatedAt!: Date;
}
