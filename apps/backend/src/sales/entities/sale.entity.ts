import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import type { PaymentMethod } from '../payment-methods.js';
import { SaleItem } from './sale-item.entity.js';

// Valores em centavos, como o preço do produto.
@Entity('sales')
export class Sale {
  // Gerado pelo terminal (PDV) e não pelo banco: é ele que torna o reenvio
  // da mesma venda (sincronização offline) idempotente.
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'int' })
  subtotal!: number;

  @Column({ type: 'int', default: 0 })
  discount!: number;

  @Column({ type: 'int' })
  total!: number;

  @Column({ type: 'int', nullable: true })
  receivedAmount!: number | null;

  @Column({ type: 'varchar', length: 20 })
  paymentMethod!: PaymentMethod;

  // true quando algum item foi cobrado por um preço diferente do da forma de
  // pagamento (Pix/dinheiro = preço Pix, cartão = preço base), como a venda
  // feita sem internet com o preço de antes de um reajuste (#234).
  @Column({ type: 'boolean', default: false })
  priceMismatch!: boolean;

  // Quando a venda aconteceu no balcão; pode ser bem antes do createdAt se
  // o terminal ficou offline.
  @Column({ type: 'timestamptz' })
  soldAt!: Date;

  // Operador do caixa (#169). Sem chave estrangeira, como o produto do item:
  // o nome fica copiado na hora da venda, então renomear ou desativar o
  // operador não muda as vendas antigas. Null nas vendas de antes do
  // operador existir (pendentes antigas do terminal).
  @Column({ type: 'uuid', nullable: true })
  operatorId!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  operatorName!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => SaleItem, (item) => item.sale)
  items!: Relation<SaleItem[]>;
}
