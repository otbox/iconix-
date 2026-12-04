import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

// Fornecedor de onde a loja compra (#306). Escopo provisório, a confirmar
// com o Sergio: só o nome e um telefone opcional.
@Entity('suppliers')
export class Supplier {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 150, example: 'Distrib. Elétrica' })
  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @ApiProperty({
    maxLength: 20,
    nullable: true,
    example: '(27) 99999-0000',
    description: 'Telefone do fornecedor. Null quando não informado.',
  })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updatedAt!: Date;
}
