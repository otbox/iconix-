import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';

// Maior inteiro que a coluna int do Postgres do backend aceita: acima disso,
// a venda nunca seria aceita na sincronização.
export const INT4_MAX = 2_147_483_647;

// Os mesmos campos do POST /api/v1/sales do backend (valores em centavos),
// mais o que só o caixa usa: o número OFF-NNNN, o nome do produto e do
// operador. Subtotal, total e troco são calculados aqui, não recebidos.
export class CreateSaleItemDto {
  // Texto, e não só UUID: o caixa sem o backend vende os produtos de exemplo
  // (id provisório), e a venda deles também precisa ficar guardada.
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  productId!: string;

  // Opcional só para as vendas antigas que estavam pendentes no navegador,
  // que guardavam o corpo do backend, sem o nome.
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  quantity!: number;

  @IsInt()
  @IsPositive()
  @Max(INT4_MAX)
  unitPrice!: number;
}

export class CreateSaleDto {
  /** UUID gerado no terminal: é o mesmo id da venda no backend. */
  @IsUUID()
  id!: string;

  /** Número do terminal, ex.: "OFF-0042". */
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  number!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSaleItemDto)
  items!: CreateSaleItemDto[];

  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  receivedAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT4_MAX)
  discount?: number;

  @IsOptional()
  @IsISO8601({ strict: true })
  soldAt?: string;

  @IsOptional()
  @IsUUID()
  operatorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  operatorName?: string;
}
