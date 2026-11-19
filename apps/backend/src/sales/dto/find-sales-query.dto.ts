import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';

export const DEFAULT_SALES_LIMIT = 20;
export const DEFAULT_TOP_PRODUCTS_LIMIT = 5;
export const MAX_SALES_LIMIT = 100;

// Só o dia, sem hora: o strict do IsISO8601 recusa 2026-02-30.
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_KEY_MESSAGE =
  '$property deve ser uma data válida no formato AAAA-MM-DD.';

/** Só o período (dias da loja), sem outros filtros: é o do resumo. */
export class SalesDateRangeQueryDto {
  @ApiPropertyOptional({
    format: 'date',
    example: '2026-11-01',
    description:
      'Primeiro dia (inclusivo), no fuso da loja (America/Sao_Paulo). Sem from e to, vale hoje.',
  })
  @IsOptional()
  @Matches(DATE_KEY, { message: DATE_KEY_MESSAGE })
  @IsISO8601({ strict: true }, { message: DATE_KEY_MESSAGE })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-11-17',
    description: 'Último dia (inclusivo), no fuso da loja.',
  })
  @IsOptional()
  @Matches(DATE_KEY, { message: DATE_KEY_MESSAGE })
  @IsISO8601({ strict: true }, { message: DATE_KEY_MESSAGE })
  to?: string;
}

/** Período e filtros comuns à listagem e aos mais vendidos. */
export class SalesPeriodQueryDto extends SalesDateRangeQueryDto {
  @ApiPropertyOptional({
    enum: PAYMENT_METHODS,
    description: 'Só as vendas pagas desta forma.',
  })
  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod;
}

export class FindSalesQueryDto extends SalesPeriodQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só as vendas que têm este produto entre os itens.',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_SALES_LIMIT,
    default: DEFAULT_SALES_LIMIT,
    description: 'Vendas por página.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SALES_LIMIT)
  limit?: number;
}

export class TopProductsQueryDto extends SalesPeriodQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_SALES_LIMIT,
    default: DEFAULT_TOP_PRODUCTS_LIMIT,
    description: 'Quantos produtos voltar.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SALES_LIMIT)
  limit?: number;
}
