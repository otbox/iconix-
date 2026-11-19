import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsPositive,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { INT4_MAX } from '../../common/constants/int4.constant.js';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';

export class CreateSaleItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: INT4_MAX,
    description: 'Unidades vendidas (inteiro, 1 ou mais)',
  })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  quantity!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: INT4_MAX,
    description: 'Preço unitário cobrado, em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @IsInt()
  @IsPositive()
  @Max(INT4_MAX)
  unitPrice!: number;
}

export class CreateSaleDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Id gerado pelo terminal. Reenviar o mesmo id devolve a venda já gravada, sem descontar o estoque de novo.',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ type: [CreateSaleItemDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSaleItemDto)
  items!: CreateSaleItemDto[];

  @ApiProperty({
    enum: PAYMENT_METHODS,
    description:
      'cash (dinheiro) e pix cobram o pixPrice; card (cartão, sem separar crédito e débito) cobra o basePrice. Preço diferente não recusa a venda: ela volta com priceMismatch.',
  })
  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    maximum: INT4_MAX,
    description:
      'Valor recebido do cliente, em centavos. Só no dinheiro: no Pix e no cartão é ignorado.',
    example: 5000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  receivedAmount?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    maximum: INT4_MAX,
    description:
      'Desconto em centavos, no máximo o subtotal. Padrão 0 quando não informado.',
    example: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  discount?: number;

  @ApiPropertyOptional({
    description:
      'Data e hora da venda no terminal (ISO 8601). Padrão: o momento do envio.',
    example: '2026-10-05T14:30:00.000Z',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  soldAt?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Operador do caixa (GET /operators). Opcional só para as vendas pendentes de antes do operador existir; um id que não existe recusa a venda.',
  })
  @IsOptional()
  @IsUUID()
  operatorId?: string;
}
