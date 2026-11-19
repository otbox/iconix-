import { ApiProperty } from '@nestjs/swagger';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';
import { TopProductDto } from './sale-list-response.dto.js';

// Valores em centavos, como no resto das vendas.

export class PaymentMethodSummaryDto {
  @ApiProperty({ enum: PAYMENT_METHODS })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ description: 'Vendas pagas desta forma no período' })
  salesCount!: number;

  @ApiProperty({
    description: 'Total líquido (com desconto) pago desta forma, em centavos',
    example: 25980,
  })
  total!: number;
}

export class SalesSummaryDto {
  @ApiProperty({
    format: 'date',
    example: '2026-11-18',
    description: 'Primeiro dia do período (inclusivo), no fuso da loja',
  })
  from!: string;

  @ApiProperty({
    format: 'date',
    example: '2026-11-18',
    description: 'Último dia do período (inclusivo), no fuso da loja',
  })
  to!: string;

  @ApiProperty({ description: 'Vendas no período', example: 3 })
  salesCount!: number;

  @ApiProperty({
    description: 'Soma dos subtotais (antes do desconto), em centavos',
    example: 28980,
  })
  grossTotal!: number;

  @ApiProperty({
    description: 'Soma dos descontos, em centavos',
    example: 1000,
  })
  discountTotal!: number;

  @ApiProperty({
    description: 'grossTotal − discountTotal, em centavos',
    example: 27980,
  })
  netTotal!: number;

  @ApiProperty({
    description:
      'netTotal ÷ salesCount, arredondado para o centavo; 0 sem vendas',
    example: 9327,
  })
  averageTicket!: number;

  @ApiProperty({
    type: [PaymentMethodSummaryDto],
    description: 'Só as formas que tiveram venda, da de maior total',
  })
  byPaymentMethod!: PaymentMethodSummaryDto[];

  @ApiProperty({
    type: [TopProductDto],
    description: 'Os 5 mais vendidos do período, por unidades',
  })
  topProducts!: TopProductDto[];

  @ApiProperty({
    nullable: true,
    type: Date,
    description: 'soldAt da venda mais recente do período; null sem vendas',
  })
  lastSoldAt!: Date | null;
}
