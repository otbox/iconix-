import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { FiadoStatus } from '../fiado.types.js';

// Venda fiada anotada pelo dono: quem deve, quanto e quando promete pagar.
// Não liga com a venda do PDV: é o caderninho do balcão no ERP.
@Entity('fiados')
@Index(['status', 'dueDate'])
export class Fiado {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  customerName!: string;

  // Em centavos, como os preços.
  @Column({ type: 'int' })
  amount!: number;

  // Dia em que o cliente prometeu pagar, "AAAA-MM-DD" no dia da loja (como a
  // data das movimentações de estoque). Texto nesse formato ordena e compara
  // como data.
  @Column({ type: 'varchar', length: 10 })
  dueDate!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @Column({ type: 'varchar', length: 10, default: 'pending' })
  status!: FiadoStatus;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
