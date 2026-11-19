import { ApiProperty } from '@nestjs/swagger';
import { PAYMENT_METHODS, type PaymentMethod } from '../payment-methods.js';
import type { Sale } from '../entities/sale.entity.js';
import type { SaleItem } from '../entities/sale-item.entity.js';

type SaleItemFields = Pick<
  SaleItem,
  'productId' | 'name' | 'quantity' | 'unitPrice'
>;

type SaleFields = Pick<
  Sale,
  | 'id'
  | 'subtotal'
  | 'discount'
  | 'total'
  | 'paymentMethod'
  | 'receivedAmount'
  | 'priceMismatch'
  | 'soldAt'
  | 'operatorId'
  | 'operatorName'
> & { items: SaleItemFields[] };

export class SaleItemDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ description: 'Nome do produto no momento da venda' })
  name!: string;

  @ApiProperty()
  quantity!: number;

  @ApiProperty({ description: 'Preço unitário em centavos', example: 1990 })
  unitPrice!: number;

  @ApiProperty({
    description: 'quantity × unitPrice, em centavos',
    example: 3980,
  })
  total!: number;
}

export class StockWarningDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'Estoque atual, abaixo de zero', example: -1 })
  stockQuantity!: number;
}

export class SaleDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Soma dos itens, em centavos', example: 3980 })
  subtotal!: number;

  @ApiProperty({ description: 'Desconto em centavos', example: 0 })
  discount!: number;

  @ApiProperty({
    description: 'subtotal − desconto, em centavos',
    example: 3980,
  })
  total!: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Valor recebido em centavos',
    type: Number,
    nullable: true,
  })
  receivedAmount!: number | null;

  @ApiProperty({
    description:
      'true quando algum item foi cobrado por um preço diferente do da forma de pagamento (dinheiro e Pix = pixPrice, cartão = basePrice). A venda é aceita mesmo assim.',
  })
  priceMismatch!: boolean;

  @ApiProperty()
  soldAt!: Date;

  @ApiProperty({
    format: 'uuid',
    type: String,
    nullable: true,
    description: 'Operador do caixa; null nas vendas de antes do operador',
  })
  operatorId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Nome do operador no momento da venda',
    example: 'Sergio',
  })
  operatorName!: string | null;

  @ApiProperty({ type: [SaleItemDto] })
  items!: SaleItemDto[];

  static fromSale(sale: SaleFields): SaleDto {
    return Object.assign(new SaleDto(), {
      id: sale.id,
      subtotal: sale.subtotal,
      discount: sale.discount,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      receivedAmount: sale.receivedAmount,
      priceMismatch: sale.priceMismatch,
      soldAt: sale.soldAt,
      operatorId: sale.operatorId,
      operatorName: sale.operatorName,
      items: sale.items.map((item) =>
        Object.assign(new SaleItemDto(), {
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.quantity * item.unitPrice,
        }),
      ),
    });
  }
}

export class RegisteredSaleDto extends SaleDto {
  @ApiProperty({
    type: [StockWarningDto],
    description:
      'Produtos da venda que estão com estoque abaixo de zero. A venda nunca é bloqueada por falta de saldo.',
  })
  stockWarnings!: StockWarningDto[];

  static fromRegisteredSale(
    sale: SaleFields,
    stockWarnings: StockWarningDto[],
  ): RegisteredSaleDto {
    return Object.assign(new RegisteredSaleDto(), SaleDto.fromSale(sale), {
      stockWarnings,
    });
  }
}
