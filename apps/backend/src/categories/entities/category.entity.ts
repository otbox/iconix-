import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('categories')
export class Category {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 100 })
  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  // Ordem de exibição no catálogo (0 = primeira). Null = sem posição: a
  // categoria vem depois das posicionadas, em ordem alfabética.
  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 0,
    description:
      'Ordem de exibição no catálogo; null = depois das posicionadas.',
    example: 0,
  })
  @Column({ type: 'int', nullable: true })
  position!: number | null;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;
}
