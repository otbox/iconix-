import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { StockMovementType } from '../stock.types.js';

// Cada entrada, baixa, ajuste ou inventário vira uma linha. Sem FK para
// products de propósito: o histórico continua mesmo se o produto for excluído
// (como o sale_items, que guarda o id do produto sem FK).
@Entity('stock_movements')
@Index(['productId', 'createdAt'])
export class StockMovement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  productId!: string;

  @Column({ type: 'varchar', length: 20 })
  type!: StockMovementType;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ type: 'int' })
  previousStock!: number;

  @Column({ type: 'int' })
  resultingStock!: number;

  // Dia da movimentação, "AAAA-MM-DD" (campo "Data de Entrada" do ERP).
  @Column({ type: 'varchar', length: 10 })
  date!: string;

  // Fornecedor em texto livre, como a NF-e traz. Com fornecedor cadastrado
  // (#306), guarda o nome da época, como a venda guarda o nome do item.
  @Column({ type: 'varchar', length: 150, nullable: true })
  supplierName!: string | null;

  // Fornecedor cadastrado da entrada (#306): o informado ou, na compra sem
  // fornecedor digitado, o do produto. Null no texto livre e nas antigas.
  @Column({ type: 'uuid', nullable: true })
  supplierId!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  invoiceNumber!: string | null;

  // Em centavos, como o preço do produto.
  @Column({ type: 'int', nullable: true })
  unitCost!: number | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  lot!: string | null;

  // "AAAA-MM".
  @Column({ type: 'varchar', length: 7, nullable: true })
  expiresAt!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
