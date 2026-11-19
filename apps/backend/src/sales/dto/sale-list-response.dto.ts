import { ApiProperty } from '@nestjs/swagger';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';

// Valores em centavos, como no resto das vendas.

export class SaleListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Quando a venda aconteceu no balcão' })
  soldAt!: Date;

  @ApiProperty({ description: 'Soma dos itens, em centavos', example: 13990 })
  subtotal!: number;

  @ApiProperty({ description: 'Desconto em centavos', example: 1000 })
  discount!: number;

  @ApiProperty({
    description: 'subtotal − desconto, em centavos',
    example: 12990,
  })
  total!: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ description: 'Unidades vendidas (soma das quantidades)' })
  itemsCount!: number;
}

export class SaleListDto {
  @ApiProperty({
    type: [SaleListItemDto],
    description: 'Da venda mais recente para a mais antiga',
  })
  items!: SaleListItemDto[];

  @ApiProperty({ description: 'Vendas no período, somando todas as páginas' })
  totalCount!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}

export class TopProductDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ description: 'Nome do produto na venda mais recente' })
  name!: string;

  @ApiProperty({ description: 'Unidades vendidas no período' })
  quantity!: number;

  @ApiProperty({
    description: 'Soma de quantidade × preço cobrado, em centavos',
    example: 135450,
  })
  total!: number;
}
