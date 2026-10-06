import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Sale } from './sale.entity.js';

@Entity('sale_items')
export class SaleItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  saleId!: string;

  @ManyToOne(() => Sale, (sale) => sale.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'saleId' })
  sale!: Relation<Sale>;

  // Sem chave estrangeira para products: excluir um produto não pode apagar
  // nem travar o histórico de vendas. Por isso o nome fica gravado também.
  @Column({ type: 'uuid' })
  productId!: string;

  // Nome do produto no momento da venda.
  @Column({ length: 150 })
  name!: string;

  @Column({ type: 'int' })
  quantity!: number;

  // Preço cobrado no balcão, em centavos.
  @Column({ type: 'int' })
  unitPrice!: number;
}
