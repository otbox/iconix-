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

  // Quando a venda aconteceu no balcão; pode ser bem antes do createdAt se
  // o terminal ficou offline.
  @Column({ type: 'timestamptz' })
  soldAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => SaleItem, (item) => item.sale)
  items!: Relation<SaleItem[]>;
}
