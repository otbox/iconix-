import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Max, Min } from 'class-validator';
import {
  type OpeningHours,
  TIME_OF_DAY_PATTERN,
} from '../opening-hours.util.js';

const TIME_MESSAGE = 'use o formato HH:MM, de 00:00 a 23:59';

export class OpeningHoursDto implements OpeningHours {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 6,
    description: '0 = domingo … 6 = sábado.',
    example: 1,
  })
  @IsInt()
  @Min(0)
  @Max(6)
  weekday!: number;

  @ApiProperty({ description: 'Abertura (HH:MM).', example: '09:00' })
  @Matches(TIME_OF_DAY_PATTERN, { message: `opensAt: ${TIME_MESSAGE}` })
  opensAt!: string;

  @ApiProperty({
    description: 'Fechamento (HH:MM), depois da abertura.',
    example: '18:00',
  })
  @Matches(TIME_OF_DAY_PATTERN, { message: `closesAt: ${TIME_MESSAGE}` })
  closesAt!: string;
}
