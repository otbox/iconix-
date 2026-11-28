import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

// Quem opera o caixa. PROVISÓRIO (#169): escolha numa lista, sem senha nem
// PIN (variante "a" da UX #174), até o PO decidir entre lista e login.
@Entity('operators')
export class Operator {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 100, example: 'Sergio' })
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  // Inativo sai da lista do PDV, mas as vendas antigas dele continuam
  // válidas (o nome também fica gravado na venda).
  @ApiProperty({ description: 'Aparece na lista do PDV quando true' })
  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;
}
