import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsISO8601, Matches, Max, Min } from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { PROMOTION_TYPES, type PromotionType } from '../promotion.util.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_ONLY_MESSAGE = 'deve ser uma data no formato AAAA-MM-DD';

// Corpo do PUT /products/:id/promotion. A faixa do % e o desconto fixo menor
// que o preço dependem do tipo e do produto: quem confere é o service
// (assertValidPromotion), com as mensagens que o ERP também mostra.
export class SetPromotionDto {
  @ApiProperty({
    enum: PROMOTION_TYPES,
    description: 'percent: desconto em %; fixed: desconto em centavos.',
    example: 'percent',
  })
  @IsIn(PROMOTION_TYPES)
  type!: PromotionType;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: INT4_MAX,
    description:
      'Desconto: % inteiro de 1 a 99 (percent) ou centavos, menor que o preço base (fixed).',
    example: 20,
  })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  value!: number;

  @ApiProperty({
    description: 'Primeiro dia da promoção (AAAA-MM-DD, horário de São Paulo).',
    example: '2026-11-01',
  })
  @Matches(DATE_ONLY, { message: `startsOn ${DATE_ONLY_MESSAGE}` })
  @IsISO8601({ strict: true })
  startsOn!: string;

  @ApiProperty({
    description:
      'Último dia da promoção, inclusive (AAAA-MM-DD, horário de São Paulo).',
    example: '2026-11-10',
  })
  @Matches(DATE_ONLY, { message: `endsOn ${DATE_ONLY_MESSAGE}` })
  @IsISO8601({ strict: true })
  endsOn!: string;
}
